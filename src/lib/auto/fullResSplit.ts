import "server-only";
import sharp from "sharp";
import { falClient } from "./imageGen";
import { AUTO_MODEL, getClient } from "./analyze";
import { PIECE_STYLES } from "@/components/banner-editor/pieceText";
import { blendPlate, boxMask, dropSpecks, eraserInput, fillHoles, fitClean, knockOutBackground, medianGap, parseTargets, trimEdges, softenMask, toPixelBox, type SplitKind, type SplitTarget } from "./splitTargets";

/**
 * 원본 크기로 나누기 시험 (2026-11-19 사용자 "포토샵 느낌으로 오브제를 집어 옮기고, 글자도 넣고 지우되 화질이 깨지면 안 된다").
 * 관리자 시험 화면에서만. 그림을 다시 그리거나 줄이지 않는다:
 *   1) Claude 가 그림을 보고 옮길 것(물건·글자 덩어리)과 대략의 네모를 고른다 (약 10원)
 *   2) SAM 3 (fal-ai/sam-3/image) 가 원본 크기 그대로 하나씩 오린다 — 물건 레이어 = 원본 픽셀 그대로 (하나 약 7원)
 *   3) 오린 자리를 한 번에 지운 깨끗한 배경을 Bria Eraser (fal-ai/bria/eraser) 로 (약 56원) — 원본 크기가 유지되는지가 시험의 핵심
 *      지운 그림은 지운 자리에만 쓰고 나머지는 원본 픽셀 그대로 되돌려 붙인다 (지우는 모델이 그림 전체를 미세하게 바꾸므로), 배경은 무손실 WebP
 * 저장 안 함. 봐야 할 것: 결과 크기가 원본 그대로인지 · 경계 · 메운 자리 · 글자 덩어리가 글자만 오려지는지.
 */
const SAM_MODEL = "fal-ai/sam-3/image";
const ERASE_MODEL = "fal-ai/bria/eraser";
/** 배경을 AI 로 다시 그리기 (A 비교 시험): 원본 + 지울 곳 표시 그림을 주고 물건·그림자를 지운 같은 장면 */
const PLATE_MODEL = "fal-ai/nano-banana-pro/edit";
const PLATE_ASPECTS = [["1:1", 1], ["4:5", 0.8], ["3:4", 0.75], ["9:16", 0.5625], ["4:3", 4 / 3], ["16:9", 16 / 9]] as const;
const PLATE_PROMPT =
  "Image 1 is a finished promotional poster. Image 2 is a black-and-white mask of the same picture: the white areas mark elements to remove. Remove those elements completely, together with their cast shadows, contact shadows, reflections and any outline, sticker border or glow around them, and naturally rebuild what is behind them by continuing the surrounding background (table, plate, wall, window, scene). Keep everything outside the white areas exactly as it is: same composition, colors, lighting, texture, sharpness and the same remaining text. Do not add any new object, text, letter or number.";

/** 이것도 떼기: 누른 점 하나로 물건을 오리는 SAM 2 */
const POINT_MODEL = "fal-ai/sam2/image";
/** 오릴 때 고른 네모 바깥으로 이만큼(네모 크기 비율)까지만 인정한다 — 엉뚱한 곳을 같이 오리지 않게 */
const BOX_PAD = 0.08;
/** 깨끗한 사진에서 오릴 때는 넉넉히 — 포스터가 사진 가장자리를 조금 잘라 같은 음식이 조금 옮겨 있다 */
const CLEAN_PAD = 0.2;
/** 깨끗한 층과 포스터 같은 자리 색 차이(가운데 값)가 이보다 크면 다른 것을 잡은 것 — 실제 사이트 같은 음식 6~7, 사진에 없는 배지 82 */
const CLEAN_GAP = 30;

const PICK = `This image is a finished promotional poster. The shop owner wants to edit it like in Photoshop: pick up separate elements and move them around.
List the separate elements worth moving, at most 6, most important first.
- kind "object": products, food, drinks, props, stickers, badges, a hand holding a product. One entry per physically separate thing (a product together with its own plate or basket counts as one).
- kind "text": blocks of text that belong together (for example the big title lines together, the price line, the shop name). Skip tiny text.
Do not list the background, the room or scene, or large color panels and bands.
For each element give: label = a short Korean name (for example "치킨 바구니", "큰 제목", "가격"), kind, prompt = a short English noun phrase a segmentation model can find (use "text" for text), box = [x0, y0, x1, y1] the tight bounding box in 0-1000 coordinates of the image width and height.
For kind "text" also give text = the exact words printed in that block, one printed line per line (separate lines with \n), with the same spelling, numbers and symbols, nothing added, fixed or translated; and style = the lettering look: "sans" (plain gothic), "bold" (very heavy or black gothic), "serif" (serif or myeongjo), "round" (rounded), "hand" (brush or handwriting), "display" (decorative). For kind "object" give text "" and style "".`;

/** text · style = 글 조각의 글 내용 · 글씨 모양 (P-025 ③, 같은 고르기 호출에서 — 원가 그대로) */
export type FullResLayer = { label: string; kind: SplitKind; image: string; x: number; y: number; w: number; h: number; cover: number; text?: string; style?: string };
export type FullResResult = { w: number; h: number; plate: string; plateNative: { w: number; h: number }; layers: FullResLayer[]; misses: string[]; ms: number; /** 깨끗한 사진에서 바꿔 넣은 물건 수 */ cleaned: number; plateAi?: string; plateAiNative?: { w: number; h: number }; aiMs?: number };
/** 배경 만들기: 지우개 모델(지금) · AI 다시 그리기 · 둘 다 (A 비교 시험, 관리자만) */
export type PlateMode = "eraser" | "ai" | "both";

async function pickTargets(jpg: Buffer, hint: string): Promise<SplitTarget[]> {
  const small = await sharp(jpg).resize({ width: 1568, height: 1568, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  const res = await getClient().messages.create({
    model: AUTO_MODEL,
    max_tokens: 1500,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: small.toString("base64") } },
          { type: "text", text: hint ? `${PICK}\nThe owner especially wants to move: ${hint}` : PICK },
        ],
      },
    ],
    output_config: {
      effort: "low",
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["targets"],
          properties: {
            targets: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["label", "kind", "prompt", "box", "text", "style"],
                properties: { label: { type: "string" }, kind: { type: "string", enum: ["object", "text"] }, prompt: { type: "string" }, box: { type: "array", items: { type: "number" } }, text: { type: "string" }, style: { type: "string", enum: ["", ...PIECE_STYLES] } },
              },
            },
          },
        },
      },
    },
  });
  const raw = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  try {
    return parseTargets(JSON.parse(raw));
  } catch {
    return [];
  }
}

async function download(url: string): Promise<Buffer> {
  const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error("download");
  return Buffer.from(await r.arrayBuffer());
}

/** SAM 3 마스크 → 원본 크기 한 채널(0~255), 고른 네모 바깥은 지우고 가장자리를 다듬는다 (0·255 두 단계라 계단처럼 보이던 것) */
async function maskFor(imageUrl: string, t: SplitTarget, w: number, h: number, pad = BOX_PAD): Promise<Uint8Array | null> {
  const pb = toPixelBox(t.box, w, h, 0);
  const res = await falClient().subscribe(SAM_MODEL, {
    input: { image_url: imageUrl, prompt: t.prompt, box_prompts: [{ x_min: pb.x0, y_min: pb.y0, x_max: pb.x1, y_max: pb.y1 }], apply_mask: false, output_format: "png" },
  });
  const url = (res.data as { masks?: { url?: string }[] }).masks?.[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) return null;
  const { data } = await sharp(await download(url)).resize(w, h, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const keep = toPixelBox(t.box, w, h, pad);
  const m = new Uint8Array(w * h);
  for (let y = keep.y0; y < keep.y1; y++) {
    for (let x = keep.x0; x < keep.x1; x++) {
      const i = (y * w + x) * 4;
      m[y * w + x] = Math.round(((data[i] + data[i + 1] + data[i + 2]) / 3) * (data[i + 3] / 255));
    }
  }
  return softenMask(m, w, h);
}

/**
 * 레이어 바로 바깥 색 (P-018 C14): 마스크 네모를 6칸 넓힌 안에서 마스크 밖인 원본 칸의 중앙값. 적으면 null (모름 → 예전대로).
 * 글자 층 테두리 색이 이 색과 같으면 그 색은 그림 바탕, 다르면 글자를 받친 배지·띠 (knockOutBackground)
 */
function outsideColor(rgb: Buffer, mask: Uint8Array, w: number, h: number, x0: number, y0: number, x1: number, y1: number): number[] | null {
  const R = 6;
  const ch: number[][] = [[], [], []];
  for (let y = Math.max(0, y0 - R); y <= Math.min(h - 1, y1 + R); y++)
    for (let x = Math.max(0, x0 - R); x <= Math.min(w - 1, x1 + R); x++) {
      if (mask[y * w + x] > 8) continue;
      const s = (y * w + x) * 3;
      ch[0].push(rgb[s]);
      ch[1].push(rgb[s + 1]);
      ch[2].push(rgb[s + 2]);
    }
  if (ch[0].length < 20) return null;
  return ch.map((a) => a.sort((p, q) => p - q)[a.length >> 1]);
}

/** 원본 RGB + 마스크 → 마스크가 차지한 네모만 잘라낸 투명 WebP (무손실). 글자는 같이 오려진 바탕색을 빼 흰 테두리가 안 남게 */
async function cutout(rgb: Buffer, mask: Uint8Array, w: number, h: number, kind: SplitKind): Promise<Omit<FullResLayer, "label" | "kind"> | null> {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x] > 8) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  // 그림의 0.05% 도 안 되면 못 오린 것으로 본다
  if (n < w * h * 0.0005) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const out = Buffer.alloc(bw * bh * 4);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const s = ((y0 + y) * w + (x0 + x)) * 3, d = (y * bw + x) * 4;
      out[d] = rgb[s];
      out[d + 1] = rgb[s + 1];
      out[d + 2] = rgb[s + 2];
      out[d + 3] = mask[(y0 + y) * w + (x0 + x)];
    }
  }
  const px = kind === "text" ? knockOutBackground(out, bw, bh, outsideColor(rgb, mask, w, h, x0, y0, x1, y1)) : out;
  const webp = await sharp(Buffer.from(px.buffer, px.byteOffset, px.byteLength), { raw: { width: bw, height: bh, channels: 4 } }).webp({ lossless: true }).toBuffer();
  return { image: `data:image/webp;base64,${webp.toString("base64")}`, x: x0, y: y0, w: bw, h: bh, cover: Math.round((n / (w * h)) * 1000) / 1000 };
}

/**
 * 마스크 자리를 지우고 메운다 (Bria Eraser), 원본 크기 그대로. grow = 마스크를 넓히는 정도(흐림 시그마).
 * 지우는 모델은 그림 전체를 다시 만들어 남겨 둔 곳도 미세하게 바뀐다 → 지운 자리만 쓰고 나머지는 원본 픽셀 그대로 (경계는 몇 픽셀 섞음), 무손실 WebP
 */
async function eraseAndBlend(imageUrl: string, rgb: Buffer, w: number, h: number, mask: Uint8Array, grow: number): Promise<{ plate: Buffer; native: { w: number; h: number }; rgb: Uint8Array }> {
  const dilated = await sharp(Buffer.from(mask.buffer, mask.byteOffset, mask.byteLength), { raw: { width: w, height: h, channels: 1 } }).blur(Math.max(0.3, grow)).threshold(16).extractChannel(0).raw().toBuffer();
  const maskPng = await sharp(dilated, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();
  const maskUrl = await falClient().storage.upload(new Blob([new Uint8Array(maskPng)], { type: "image/png" }));
  // P-004 (B): SAM 이 만든 마스크라 mask_type automatic (기본 manual 은 붓으로 칠한 마스크용 — 옮긴 자리에 그릇 윤곽이 남음)
  const er = await falClient().subscribe(ERASE_MODEL, { input: eraserInput(imageUrl, maskUrl) });
  const plateUrl = (er.data as { image?: { url?: string } }).image?.url ?? "";
  if (!/^https:\/\//.test(plateUrl)) throw new Error("erase");
  const plateBuf = await download(plateUrl);
  const meta = await sharp(plateBuf).metadata();
  const erased = await sharp(plateBuf).resize(w, h, { fit: "fill" }).removeAlpha().raw().toBuffer();
  // 잔상 줄이기 (2026-11-20 사용자 "오브제가 이동하고 나면 잔상이 너무 크다"): 지운 그림을 지운 자리 둘레로 넉넉히(짧은 변의 약 2%) 넓혀 쓰고
  // 경계는 넓게(시그마 6, 약 15px) 섞는다. 물건에서 멀어지면 지운 그림과 원본이 거의 같아 이음매가 안 보인다 (예전 2px 경계는 밝기 차이가 윤곽선처럼 남음)
  const margin = Math.max(8, Math.round(Math.min(w, h) * 0.01));
  const reach = await sharp(dilated, { raw: { width: w, height: h, channels: 1 } }).blur(margin).threshold(6).extractChannel(0).raw().toBuffer();
  const weight = await sharp(reach, { raw: { width: w, height: h, channels: 1 } }).blur(6).extractChannel(0).raw().toBuffer();
  const mixed = blendPlate(rgb, erased, weight, w, h);
  const plate = await sharp(Buffer.from(mixed.buffer, mixed.byteOffset, mixed.byteLength), { raw: { width: w, height: h, channels: 3 } }).webp({ lossless: true }).toBuffer();
  return { plate, native: { w: meta.width ?? 0, h: meta.height ?? 0 }, rgb: mixed };
}

/**
 * P-004 (A) 떼어낸 물체 가장자리에 원래 배경이 남는 현상 (2026-11-25 실제 사이트 담솥한상: 공깃밥 왼쪽 탁자 조각, 고기 둘레 팬 조각):
 * 물건 층 가장자리 띠(짧은 변의 약 1%)에서 물건을 지운 배경(plate 같은 자리)과 색이 거의 같은 픽셀을 지우고, 가장 큰 덩어리와 떨어진 작은 조각을 지운다.
 * 못 하면 그대로.
 */
const EDGE_TOL = 14;
const SPECK_FRAC = 0.05;
async function cleanEdges(layer: Omit<FullResLayer, "label" | "kind">, plateRgb: Uint8Array, w: number, h: number): Promise<Omit<FullResLayer, "label" | "kind">> {
  const src = Buffer.from(layer.image.slice(layer.image.indexOf(",") + 1), "base64");
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const band = Math.max(6, Math.round(Math.min(w, h) / 96));
  const px = dropSpecks(trimEdges(data, info.width, info.height, layer.x, layer.y, plateRgb, w, h, { band, tol: EDGE_TOL }), info.width, info.height, SPECK_FRAC);
  const webp = await sharp(Buffer.from(px.buffer, px.byteOffset, px.byteLength), { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ lossless: true }).toBuffer();
  return { ...layer, image: `data:image/webp;base64,${webp.toString("base64")}` };
}

/**
 * A 비교 시험 (2026-11-19 사용자 "레이어 버튼을 누르면 진짜 깔끔하게 다 나뉘어 옮길 수 있게"): 지우개 모델은 오린 자리만 메워 그림자·테두리 흔적이 남았다.
 * → 원본 + 지울 곳 표시 그림을 이미지 AI(Nano Banana Pro edit)에 주고 물건을 그림자까지 지운 같은 장면을 받는다 (약 218원).
 * AI 는 그림 전체를 다시 그리므로 물건 둘레 넉넉한 범위(짧은 변의 약 4%)만 쓰고 나머지는 원본 픽셀 그대로.
 */
async function aiPlate(imageUrl: string, rgb: Buffer, w: number, h: number, mask: Uint8Array): Promise<{ plate: Buffer; native: { w: number; h: number }; rgb: Uint8Array }> {
  const solid = await sharp(Buffer.from(mask.buffer, mask.byteOffset, mask.byteLength), { raw: { width: w, height: h, channels: 1 } }).blur(4).threshold(16).extractChannel(0).raw().toBuffer();
  const maskPng = await sharp(solid, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();
  const maskUrl = await falClient().storage.upload(new Blob([new Uint8Array(maskPng)], { type: "image/png" }));
  const ratio = w / h;
  const aspect = PLATE_ASPECTS.reduce((a, b) => (Math.abs(b[1] - ratio) < Math.abs(a[1] - ratio) ? b : a))[0];
  const res = await falClient().subscribe(PLATE_MODEL, { input: { prompt: PLATE_PROMPT, image_urls: [imageUrl, maskUrl], aspect_ratio: aspect, resolution: "2K", num_images: 1, output_format: "png" } });
  const url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new Error("ai-plate");
  const buf = await download(url);
  const meta = await sharp(buf).metadata();
  const drawn = await sharp(buf).resize(w, h, { fit: "fill" }).removeAlpha().raw().toBuffer();
  // 물건 둘레 넉넉히 (그림자까지) → 경계 3px 섞기
  const sigma = Math.max(8, Math.round(Math.min(w, h) * 0.02));
  const near = await sharp(solid, { raw: { width: w, height: h, channels: 1 } }).blur(sigma).threshold(6).extractChannel(0).raw().toBuffer();
  const weight = await sharp(near, { raw: { width: w, height: h, channels: 1 } }).blur(3).extractChannel(0).raw().toBuffer();
  const mixed = blendPlate(rgb, drawn, weight, w, h);
  const plate = await sharp(Buffer.from(mixed.buffer, mixed.byteOffset, mixed.byteLength), { raw: { width: w, height: h, channels: 3 } }).webp({ lossless: true }).toBuffer();
  return { plate, native: { w: meta.width ?? 0, h: meta.height ?? 0 }, rgb: mixed };
}

/** data URL → 원본 RGB · 크기 · fal 에 올린 주소 */
type Loaded = { rgb: Buffer; w: number; h: number; url: string; jpg: Buffer };
async function loadImage(dataUrl: string): Promise<Loaded> {
  const m = /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("image");
  const src = sharp(Buffer.from(m[1], "base64")).removeAlpha();
  const { data: rgb, info } = await src.clone().raw().toBuffer({ resolveWithObject: true });
  const jpg = await src.clone().jpeg({ quality: 95 }).toBuffer();
  const url = await falClient().storage.upload(new Blob([new Uint8Array(jpg)], { type: "image/jpeg" }));
  return { rgb, w: info.width, h: info.height, url, jpg };
}

/**
 * 수정 화면 깨끗한 음식 층 (2026-11-25 사용자 "음식사진이랑 배경을 먼저 놓고 텍스트 작업이 들어가니까 오브젝트 별로 누끼를 따놓고 수정모드에서"):
 * 포스터에서 오린 물건에는 위에 얹힌 글자 자국이 딸려 온다 → 사진 먼저로 고른 글자 없는 사진(같은 장면)에서 같은 네모·같은 말로 다시 오려
 * 포스터 물건 자리에 맞춘다 (splitTargets fitClean). 못 오리거나 못 맞추면 null — 포스터에서 오린 것 그대로.
 */
async function cleanLayer(clean: Loaded, t: SplitTarget, poster: Omit<FullResLayer, "label" | "kind">, rgb: Buffer, w: number, h: number): Promise<Omit<FullResLayer, "label" | "kind"> | null> {
  const raw = await maskFor(clean.url, t, clean.w, clean.h, CLEAN_PAD);
  const cut = raw ? await cutout(clean.rgb, fillHoles(raw, clean.w, clean.h), clean.w, clean.h, "object") : null;
  const fit = cut ? fitClean(poster, { w, h }, cut, { w: clean.w, h: clean.h }) : null;
  if (!cut || !fit) return null;
  const src = Buffer.from(cut.image.slice(cut.image.indexOf(",") + 1), "base64");
  const px = await sharp(src).resize(fit.w, fit.h, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  // 사진에 없는 것(포스터에만 그린 배지 등)을 같은 네모로 잡았는지: 포스터 같은 자리 색과 비교 (2026-11-25 실제 사이트 배지 자리에 벽 얼룩)
  const gap = medianGap(px, fit.w, fit.h, fit.x, fit.y, rgb, w, h);
  console.info("[auto/split] 깨끗한 층", t.label, `차이 ${gap}`);
  if (gap > CLEAN_GAP) return null;
  const webp = await sharp(px, { raw: { width: fit.w, height: fit.h, channels: 4 } }).webp({ lossless: true }).toBuffer();
  return { image: `data:image/webp;base64,${webp.toString("base64")}`, x: fit.x, y: fit.y, w: fit.w, h: fit.h, cover: poster.cover };
}

/**
 * 이것도 떼기 (2026-11-19 편집기 "고치기", 50크레딧): 배경에서 누른 자리(x, y 원본 좌표)의 물건을 원본 크기로 오려 새 레이어로,
 * 그 자리는 지우고 메운 배경을 돌려준다. 너무 크게(그림의 60% 넘게) 잡히면 물건을 못 찾은 것으로 본다.
 */
export async function detachAt(input: { image: string; x: number; y: number }): Promise<{ layer: Omit<FullResLayer, "label" | "kind">; plate: string; w: number; h: number }> {
  const img = await loadImage(input.image);
  const x = Math.min(img.w - 1, Math.max(0, Math.round(input.x))), y = Math.min(img.h - 1, Math.max(0, Math.round(input.y)));
  // 점만으로 오리는 SAM 2 (2026-11-19 실제 사이트: SAM 3 은 글로 개념을 찾는 모델이라 "object" 로는 누른 밤을 못 찾음)
  const res = await falClient().subscribe(POINT_MODEL, {
    input: { image_url: img.url, prompts: [{ x, y, label: 1 as unknown as "1" }], apply_mask: false, output_format: "png" },
  });
  const url = (res.data as { image?: { url?: string } }).image?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new Error("not-found");
  const { data } = await sharp(await download(url)).resize(img.w, img.h, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const raw = new Uint8Array(img.w * img.h);
  for (let p = 0; p < raw.length; p++) raw[p] = Math.round(((data[p * 4] + data[p * 4 + 1] + data[p * 4 + 2]) / 3) * (data[p * 4 + 3] / 255));
  // 누른 자리가 마스크 안이어야 그 물건 (엉뚱한 곳을 잡았으면 못 찾은 것)
  if (raw[y * img.w + x] < 128) throw new Error("not-found");
  const mask = softenMask(raw, img.w, img.h);
  const layer = await cutout(img.rgb, mask, img.w, img.h, "object");
  if (!layer || layer.cover > 0.6) throw new Error("not-found");
  const { plate, rgb: plateRgb } = await eraseAndBlend(img.url, img.rgb, img.w, img.h, mask, 7);
  const clean = await cleanEdges(layer, plateRgb, img.w, img.h).catch(() => layer);
  return { layer: clean, plate: `data:image/webp;base64,${plate.toString("base64")}`, w: img.w, h: img.h };
}

export async function splitFullRes(input: { image: string; hint?: string; plate?: PlateMode; /** 사진 먼저로 고른 글자 없는 사진 (같은 장면) */ photo?: string }): Promise<FullResResult> {
  const t0 = Date.now();
  const m = /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(input.image);
  if (!m) throw new Error("image");
  const src = sharp(Buffer.from(m[1], "base64")).removeAlpha();
  const { data: rgb, info } = await src.clone().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const jpg = await src.clone().jpeg({ quality: 95 }).toBuffer();
  const [targets, imageUrl, clean] = await Promise.all([
    pickTargets(jpg, input.hint?.trim() ?? ""),
    falClient().storage.upload(new Blob([new Uint8Array(jpg)], { type: "image/jpeg" })),
    input.photo ? loadImage(input.photo).catch(() => null) : null,
  ]);
  if (!targets.length) throw new Error("no-targets");

  const misses: string[] = [];
  const cut = await Promise.all(
    targets.map(async (t) => {
      try {
        const raw = await maskFor(imageUrl, t, w, h);
        // 깨끗한 사진이 있으면 물건 안쪽 구멍도 지운다 — 뚝배기 속 찌개가 배경에 남아 유령 그릇이 그려졌다 (2026-11-25 실제 사이트).
        // 사진이 없는 예전 포스터는 그대로 (구멍 자리에 글자가 얹혀 있을 수 있어 채우면 글자 자국이 층에 딸려 온다)
        const mask = raw && clean && t.kind === "object" ? fillHoles(raw, w, h) : raw;
        const layer = mask ? await cutout(rgb, mask, w, h, t.kind) : null;
        if (!layer || !mask) {
          misses.push(t.label);
          return null;
        }
        return { t, mask, layer, cleaned: false as boolean };
      } catch {
        misses.push(t.label);
        return null;
      }
    }),
  );
  const got = cut.filter((c): c is NonNullable<typeof c> => c !== null);
  if (!got.length) throw new Error("no-masks");

  // 지울 자리 = 오린 것 전부를 합쳐 넓힌 것 (가장자리 테두리·그림자 찌꺼기까지 — 실제 사이트에서 접시를 뗀 자리에 테두리가 옅게 남아 4 → 7 로 넓힘)
  const union = Buffer.alloc(w * h);
  // 글자 덩어리는 글자 모양 대신 감싸는 네모 칸을 지운다 (글자 모양 잔상 방지, 2026-11-20)
  for (const g of got) {
    const area = g.t.kind === "text" ? boxMask(g.mask, w, h, 0.04) : g.mask;
    for (let i = 0; i < union.length; i++) if (area[i] > union[i]) union[i] = area[i];
  }
  // 지울 자리는 포스터에서 오린 마스크, 올려 놓는 물건만 깨끗한 사진에서 — 하나씩 (2026-11-25 실제 사이트: 포스터 자르기와 한꺼번에 돌리니
  // 서버 메모리 512MB 를 넘겨 서버가 다시 켜졌다). 배경 지우기는 거의 기다리는 시간이라 그동안 같이 한다
  const swapClean = async () => {
    if (!clean) return;
    for (const g of got) {
      if (g.t.kind !== "object") continue;
      const fresh = await cleanLayer(clean, g.t, g.layer, rgb, w, h).catch(() => null);
      if (fresh) {
        g.layer = fresh;
        g.cleaned = true;
      }
    }
  };
  const mode = input.plate ?? "eraser";
  const t1 = Date.now();
  const [er, ai] = await Promise.all([
    mode !== "ai" ? eraseAndBlend(imageUrl, rgb, w, h, union, 7) : null,
    mode !== "eraser" ? aiPlate(imageUrl, rgb, w, h, union).then((r) => ({ ...r, ms: Date.now() - t1 })) : null,
    swapClean(),
  ]);
  const first = er ?? ai;
  if (!first) throw new Error("plate");
  const extra = er && ai ? { plateAi: `data:image/webp;base64,${ai.plate.toString("base64")}`, plateAiNative: ai.native, aiMs: ai.ms } : {};
  // P-004 (A): 물건 층 가장자리의 배경 조각 지우기 (배경이 다 만들어진 뒤, 하나씩)
  for (const g of got) if (g.t.kind === "object") g.layer = await cleanEdges(g.layer, first.rgb, w, h).catch(() => g.layer);

  return {
    w,
    h,
    plate: `data:image/webp;base64,${first.plate.toString("base64")}`,
    plateNative: first.native,
    ...extra,
    layers: got.map((g) => ({ label: g.t.label, kind: g.t.kind, ...g.layer, ...(g.t.text ? { text: g.t.text } : {}), ...(g.t.style ? { style: g.t.style } : {}) })),
    misses,
    ms: Date.now() - t0,
    cleaned: got.filter((g) => g.cleaned).length,
  };
}
