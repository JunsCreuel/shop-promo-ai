import "server-only";
import sharp from "sharp";
import { falClient } from "./imageGen";
import { meterFal } from "./costMeter";
import { bumpGenerated } from "@/lib/stats/generated";
import { readImageTexts, type FullResult } from "./fullRender";

/**
 * C안 시험 (2026-12-07 대표 "C안 시험부터 진행해줘", 관리자만): 그림 전체를 다시 그리지 않고 고칠 글자 자리만 다시 그린다.
 *   1) 원본에서 고칠 자리(글자 상자 + 새 글자 자리, 넉넉히)만 잘라 낸다
 *   2) 같은 자리의 미리보기(원래 글자를 덮고 고른 크기 · 글꼴로 새로 쓴 것 — 화면 캔버스가 그림)를 밑그림으로 같이 준다
 *   3) 그림 AI(Nano Banana Pro edit)가 그 조각만 원래 포스터 글씨 느낌으로 다시 그림 (한 장 약 218원)
 *   4) 가장자리를 흐린 가림판으로 원본 위에 붙인다 — 가림판 밖은 원본 픽셀 그대로
 * 저장 안 함. 봐야 할 것: 글자가 맞게 나오는지 · 원래 글씨 느낌(색 · 효과)을 따르는지 · 붙인 경계가 보이는지.
 */
const MODEL = "fal-ai/nano-banana-pro/edit";
const ASPECTS = [["1:1", 1], ["4:5", 0.8], ["3:4", 0.75], ["2:3", 2 / 3], ["9:16", 0.5625], ["5:4", 1.25], ["4:3", 4 / 3], ["3:2", 1.5], ["16:9", 16 / 9], ["21:9", 21 / 9]] as const;

// 원본을 같이 주면 그림 AI 가 원본으로 되돌아감 (2026-12-07 시험 1 · 2: 원본과 차이 13, 밑그림과 30) → 밑그림 한 장만 준다
// 글꼴을 고르지 않았으면 밑그림 글자는 자리 · 크기만 잡은 임시 글자 — 모양은 그 포스터 글씨처럼 (2026-12-07 대표 "로고를 왜 이렇게 납작하게 까는 거야, 내가 시킨 거 아니잖아": 밑그림 고딕을 그대로 따라 그렸음)
const prompt = (text: string, font: boolean) =>
  `This is a piece of a finished promotional poster where the text "${text}" was just retyped as a placeholder in flat plain lettering on top of a flat color patch.
Keep the text at this position and size, do not make it smaller or move it.
${
  font
    ? "Keep the letter shape (font family) of the placeholder: the owner chose this typeface. Render it as finished poster lettering."
    : "The placeholder typeface is only a stand-in: do NOT copy its plain look. Design the letters as a finished shop-name logotype that belongs to this poster: match the lettering style of the other text in this piece and of the poster (weight, letter spacing, proportions, finish), set on one line when it fits, crisp and well kerned."
}
Use the same text color. Remove the flat color patch completely and continue the surrounding background and scene naturally behind the letters, matching the texture, lighting and grain around it. Keep everything outside the patch exactly as it is.
The text must read exactly "${text}" with the same spelling, nothing added, removed or translated. Do not add any other text, letter, number or object.`;

async function dataBuf(dataUrl: string): Promise<Buffer> {
  const m = /^data:image\/(?:jpeg|png|webp);base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("image");
  return Buffer.from(m[1], "base64");
}

async function upload(buf: Buffer): Promise<string> {
  return falClient().storage.upload(new Blob([new Uint8Array(buf)], { type: "image/jpeg" }));
}

export type MaskEditResult = { image: string; crop: { before: string; guide: string; after: string }; region: [number, number, number, number] };

/** region = 고칠 자리 [x, y, w, h] (그림 너비 · 높이에 대한 0~100) */
export async function maskEdit(input: { original: string; guide: string; text: string; font?: boolean; region: [number, number, number, number] }): Promise<MaskEditResult> {
  const orig = sharp(await dataBuf(input.original)).removeAlpha();
  const { width: W = 0, height: H = 0 } = await orig.metadata();
  if (!W || !H) throw new Error("image");
  const guideFull = await sharp(await dataBuf(input.guide)).removeAlpha().resize(W, H, { fit: "fill" }).toBuffer();
  // 고칠 자리 둘레로 넉넉히 (그림 AI 가 주변 결을 보고 이어 그리게)
  const [rx, ry, rw, rh] = [(input.region[0] / 100) * W, (input.region[1] / 100) * H, (input.region[2] / 100) * W, (input.region[3] / 100) * H];
  const padX = Math.max(rw * 0.25, W * 0.04);
  const padY = Math.max(rh * 0.5, H * 0.03);
  const left = Math.max(0, Math.floor(rx - padX));
  const top = Math.max(0, Math.floor(ry - padY));
  const cw = Math.min(W - left, Math.ceil(rw + padX * 2));
  const ch = Math.min(H - top, Math.ceil(rh + padY * 2));
  const crop = { left, top, width: cw, height: ch };
  const before = await sharp(await orig.clone().jpeg({ quality: 95 }).toBuffer()).extract(crop).jpeg({ quality: 95 }).toBuffer();
  const guide = await sharp(guideFull).extract(crop).jpeg({ quality: 95 }).toBuffer();
  const ratio = cw / ch;
  const aspect = ASPECTS.reduce((a, b) => (Math.abs(Math.log(b[1] / ratio)) < Math.abs(Math.log(a[1] / ratio)) ? b : a))[0];
  const u2 = await upload(guide);
  const res = await falClient().subscribe(MODEL, { input: { prompt: prompt(input.text, Boolean(input.font)), image_urls: [u2], aspect_ratio: aspect, resolution: "2K", num_images: 1, output_format: "png" } });
  meterFal(MODEL);
  void bumpGenerated(1);
  const url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new Error("mask-edit");
  const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error("download");
  const drawn = await sharp(Buffer.from(await r.arrayBuffer())).removeAlpha().resize(cw, ch, { fit: "fill" }).jpeg({ quality: 95 }).toBuffer();
  // 가림판: 고칠 자리(조금 넓게)만 흰색, 가장자리를 흐리게 → 조각의 알파로
  const inset = (n: number) => Math.round(n);
  // 정한 자리 안에서만 (2026-12-07 실서버: 위아래로 넓게 잡아 바로 위 가격 줄까지 바뀜). 흐린 가장자리도 자리 안쪽으로
  const feather = Math.max(3, Math.round(Math.min(rw, rh) * 0.08));
  const mx = inset(Math.max(0, rx - left + feather));
  const my = inset(Math.max(0, ry - top + feather));
  const mw = inset(Math.max(1, Math.min(cw - mx, rw - feather * 2)));
  const mh = inset(Math.max(1, Math.min(ch - my, rh - feather * 2)));
  const plain = Buffer.alloc(cw * ch);
  for (let y = my; y < Math.min(ch, my + mh); y++) plain.fill(255, y * cw + mx, y * cw + Math.min(cw, mx + mw));
  const mask = await sharp(plain, { raw: { width: cw, height: ch, channels: 1 } })
    .blur(feather)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const patch = await sharp(drawn).joinChannel(mask, { raw: { width: cw, height: ch, channels: 1 } }).png().toBuffer();
  const out = await orig.clone().composite([{ input: patch, left, top }]).jpeg({ quality: 92 }).toBuffer();
  const url64 = (b: Buffer, t = "jpeg") => `data:image/${t};base64,${b.toString("base64")}`;
  return {
    image: url64(out),
    crop: { before: url64(before), guide: url64(guide), after: url64(drawn) },
    region: [(left / W) * 100, (top / H) * 100, (cw / W) * 100, (ch / H) * 100],
  };
}

/**
 * 디테일 수정을 그 자리만 (2026-12-07 대표 "1번 C안으로 진행해줘"): /api/auto/full revise.local 이 부른다.
 * 그린 조각의 글자를 읽어 새 글이 그대로 있는지만 본다 (나머지는 원본 픽셀이라 다시 볼 것이 없음). 두 번까지.
 */
export async function localRender(input: { original: string; guide: string; text: string; old: string; font?: boolean; region: [number, number, number, number] }): Promise<FullResult> {
  const want = flatText(input.text);
  const old = flatText(input.old);
  // 붙인 자리에 걸친 다른 글(가격 등)은 그대로 있어야 한다 (2026-12-07 실서버: 가격 줄이 겹치고 "65,00원"으로 바뀌었는데 새 글만 보고 통과)
  let keep: string[] | null = null;
  let last: MaskEditResult | null = null;
  let seen: string[] = [];
  let readError: string | undefined;
  for (let tries = 1; tries <= 2; tries++) {
    last = await maskEdit(input);
    if (!keep) {
      const was = await readImageTexts(await cropOf(input.original, last.region));
      keep = (was.texts ?? []).map(flatText).filter((t) => t.length >= 2 && !old.includes(t) && !t.includes(old) && !want.includes(t));
    }
    const read = await readImageTexts(await cropOf(last.image, last.region));
    if (read.texts === undefined) {
      readError = read.error;
      continue;
    }
    seen = read.texts;
    const all = flatText(seen.join(""));
    const lost = keep.filter((t) => !all.includes(t));
    if (all.includes(want) && !lost.length) return { image: last.image, tries, checked: true, textOk: true, seen, missing: [], extraNumbers: [], priceIssues: [] };
  }
  return { image: last?.image ?? "", tries: 2, checked: !readError || seen.length > 0, textOk: false, seen, missing: [input.text], extraNumbers: [], priceIssues: [], ...(readError ? { readError } : {}) };
}

const flatText = (s: string) => s.replace(/[\s·.,'"“”‘’]/g, "").toLowerCase();

/** 그림에서 그 자리만 (0~100) */
async function cropOf(dataUrl: string, region: [number, number, number, number]): Promise<string> {
  const buf = Buffer.from(dataUrl.split(",")[1] ?? "", "base64");
  const { width: W = 0, height: H = 0 } = await sharp(buf).metadata();
  const left = Math.max(0, Math.floor((region[0] / 100) * W));
  const top = Math.max(0, Math.floor((region[1] / 100) * H));
  const out = await sharp(buf)
    .extract({ left, top, width: Math.max(1, Math.min(W - left, Math.round((region[2] / 100) * W))), height: Math.max(1, Math.min(H - top, Math.round((region[3] / 100) * H))) })
    .jpeg({ quality: 92 })
    .toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}
