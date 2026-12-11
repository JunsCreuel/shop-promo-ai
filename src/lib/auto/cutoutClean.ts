import sharp from "sharp";

/**
 * 누끼 PNG 의 완전히 투명한 곳 색을 흰색으로 지운다 (2026-11-28 P-018).
 * Bria 누끼는 투명한 곳의 색 값에 원래 사진(창문·나무 식탁·소스 방울)을 그대로 남긴다. 화면에는 안 보이지만
 * 투명도를 무시하는 그림 AI 는 그 장면을 보고, 지운 식탁·방울을 같은 자리에 다시 그렸다. 반투명 가장자리는 그대로 둔다.
 */
export async function clearHiddenPixels(buf: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) data[i] = data[i + 1] = data[i + 2] = 255;
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toBuffer();
}
