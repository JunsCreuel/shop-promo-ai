import "server-only";
import sharp from "sharp";

/**
 * 바탕색으로 이어 늘리기 (P-027, 2026-12-01 팀장 결정 1번 "카카오 3.2:1 · 쇼핑몰 PC 4:1 = 21:9 를 그려 늘림 · 모바일 1.5:1 은 16:9 를 위아래 이어 늘림").
 * 웹배너 틀은 바탕이 한 색 또는 같은 색 그러데이션이라, 그린 그림의 가장자리 색을 줄(가로로 늘릴 때) · 칸(위아래로 늘릴 때)마다 이어 칠한다.
 * 글자는 다시 그리지 않으므로 글자 검사를 다시 하지 않는다. 그림 비용 0원. 반반 틀(사진 칸)은 이음매가 보여 띠 크기에 쓰지 않는다 (webPlaces).
 */
export type WidenTarget = { ratio: number } | { width: number; height: number };

/** 가장자리 8px 을 1px 로 평균 → 살짝 흐림(JPEG 잡티로 생기는 줄무늬 줄이기) → 채울 너비로 늘림 */
async function edgeFill(buf: Buffer, region: { left: number; top: number; width: number; height: number }, along: "x" | "y", size: number): Promise<Buffer> {
  const strip = sharp(buf).extract(region).resize(along === "x" ? 1 : region.width, along === "x" ? region.height : 1, { fit: "fill" });
  const one = await strip.toBuffer();
  const soft = await sharp(one).resize(along === "x" ? 3 : region.width, along === "x" ? region.height : 3, { fit: "fill", kernel: "nearest" }).blur(1.2).toBuffer();
  return sharp(soft)
    .resize(along === "x" ? size : region.width, along === "x" ? region.height : size, { fit: "fill", kernel: "nearest" })
    .toBuffer();
}

export async function widen(buf: Buffer, target: WidenTarget): Promise<Buffer> {
  const src = sharp(buf).removeAlpha();
  const { width: W = 0, height: H = 0 } = await src.metadata();
  const base = await src.toBuffer();
  const ratio = "ratio" in target ? target.ratio : target.width / target.height;
  const E = 8;
  let canvas: Buffer;
  if (ratio > W / H) {
    const W2 = Math.round(H * ratio);
    const padL = Math.floor((W2 - W) / 2);
    const padR = W2 - W - padL;
    const [l, r] = await Promise.all([edgeFill(base, { left: 0, top: 0, width: E, height: H }, "x", Math.max(1, padL)), edgeFill(base, { left: W - E, top: 0, width: E, height: H }, "x", Math.max(1, padR))]);
    canvas = await sharp({ create: { width: W2, height: H, channels: 3, background: "#ffffff" } })
      .composite([...(padL ? [{ input: l, left: 0, top: 0 }] : []), ...(padR ? [{ input: r, left: padL + W, top: 0 }] : []), { input: base, left: padL, top: 0 }])
      .png()
      .toBuffer();
  } else {
    const H2 = Math.round(W / ratio);
    const padT = Math.floor((H2 - H) / 2);
    const padB = H2 - H - padT;
    const [t, b] = await Promise.all([edgeFill(base, { left: 0, top: 0, width: W, height: E }, "y", Math.max(1, padT)), edgeFill(base, { left: 0, top: H - E, width: W, height: E }, "y", Math.max(1, padB))]);
    canvas = await sharp({ create: { width: W, height: H2, channels: 3, background: "#ffffff" } })
      .composite([...(padT ? [{ input: t, left: 0, top: 0 }] : []), ...(padB ? [{ input: b, left: 0, top: padT + H }] : []), { input: base, left: 0, top: padT }])
      .png()
      .toBuffer();
  }
  const size = "ratio" in target ? { width: 2048, height: 2048, fit: "inside" as const, withoutEnlargement: true } : { width: target.width, height: target.height, fit: "fill" as const };
  return sharp(canvas).resize(size).jpeg({ quality: 88 }).toBuffer();
}

/** data URL 그림을 늘려 data URL(jpeg)로 */
export async function widenDataUrl(dataUrl: string, target: WidenTarget): Promise<string> {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const out = await widen(Buffer.from(b64, "base64"), target);
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}
