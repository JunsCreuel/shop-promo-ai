/**
 * 아래 로고 줄에 넣을 로고 (2026-12-08 대표 "로고 줄 진행해줘"): 긴 변 600 PNG 로 줄인다 — 투명 바탕을 지키고, 서버 한 장 1.5MB 안.
 * 서버(logoStrip.ts)가 흰 바탕은 투명으로 바꾸고 띠 색에 맞춰 붙인다.
 */
export const LOGOS_MAX = 4;

export async function logoDataUrl(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * s));
  c.height = Math.max(1, Math.round(bmp.height * s));
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/png");
}
