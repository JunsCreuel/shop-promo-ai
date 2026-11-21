import type { PosterPhoto } from "./composePhotoPoster";

/**
 * 배경을 지운 사진에서 빈 가장자리를 잘라 낸다 (브라우저).
 * 누끼는 원래 사진 크기 그대로 와서 음식이 한쪽 구석에 작게 있을 수 있다 → 음식이 있는 네모만 남겨야 포스터에서 크기·자리를 맞출 수 있다.
 * 음식 픽셀은 건드리지 않는다 (자르기만). 긴 변은 MAX 까지 줄인다.
 */
const MAX = 1600;
const ALPHA_MIN = 16;

export async function trimCutout(dataUrl: string): Promise<PosterPhoto> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * k));
  const h = Math.max(1, Math.round(img.naturalHeight * k));
  const full = document.createElement("canvas");
  full.width = w;
  full.height = h;
  const ctx = full.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < ALPHA_MIN) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < x0 || y1 < y0) throw new Error("empty cutout");
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  const out = document.createElement("canvas");
  out.width = cw;
  out.height = ch;
  out.getContext("2d")!.drawImage(full, x0, y0, cw, ch, 0, 0, cw, ch);
  const webp = out.toDataURL("image/webp", 0.92);
  return { src: webp.startsWith("data:image/webp") ? webp : out.toDataURL("image/png"), w: cw, h: ch };
}
