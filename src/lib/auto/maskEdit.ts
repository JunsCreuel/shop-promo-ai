import "server-only";
import sharp from "sharp";
import { falClient } from "./imageGen";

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

// 그림 AI 는 첫 그림을 지키려 해서 (2026-12-07 첫 시험: 원본 조각을 거의 그대로 돌려줌) 밑그림을 첫 그림(고칠 바탕)으로, 원본을 둘째(글씨 느낌 참고)로 준다
const prompt = (text: string) =>
  `Image 1 is a layout draft of a piece of a promotional poster: the text "${text}" has been typed in flat plain lettering at its new size, position and font family, on top of a flat cover patch. Image 2 is the same piece of the finished poster before the change, with the old smaller text.
Turn image 1 into the finished poster piece: keep the text exactly at the size, position, line breaks and font family shown in image 1 (do not shrink it back to image 2), but render the letters as finished poster lettering with the same color, finish, outline, shadow or glow as the text in image 2.
Remove the flat cover patch and continue the background, hair, skin and scene of image 2 naturally behind the text. Everything outside the text must look like image 2.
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
export async function maskEdit(input: { original: string; guide: string; text: string; region: [number, number, number, number] }): Promise<MaskEditResult> {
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
  const [u1, u2] = await Promise.all([upload(before), upload(guide)]);
  const res = await falClient().subscribe(MODEL, { input: { prompt: prompt(input.text), image_urls: [u2, u1], aspect_ratio: aspect, resolution: "2K", num_images: 1, output_format: "png" } });
  const url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new Error("mask-edit");
  const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error("download");
  const drawn = await sharp(Buffer.from(await r.arrayBuffer())).removeAlpha().resize(cw, ch, { fit: "fill" }).jpeg({ quality: 95 }).toBuffer();
  // 가림판: 고칠 자리(조금 넓게)만 흰색, 가장자리를 흐리게 → 조각의 알파로
  const inset = (n: number) => Math.round(n);
  const mx = inset(Math.max(0, rx - left - rw * 0.1));
  const my = inset(Math.max(0, ry - top - rh * 0.25));
  const mw = inset(Math.min(cw - mx, rw * 1.2));
  const mh = inset(Math.min(ch - my, rh * 1.5));
  const feather = Math.max(4, Math.round(Math.min(rw, rh) * 0.15));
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
