/** 투명 층(RGBA)의 가장자리 색 = 투명한 곳(알파 128 미만)과 맞닿은 불투명 픽셀들의 평균. 없으면 회색 (P-004 인쇄용 고화질에서 투명한 곳을 채울 색) */
export function edgeColor(
  rgba: Uint8Array,
  w: number,
  h: number,
): { r: number; g: number; b: number } {
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  const solid = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h && rgba[(y * w + x) * 4 + 3] >= 128;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (
        !solid(x, y) ||
        (solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1))
      )
        continue;
      const i = (y * w + x) * 4;
      r += rgba[i];
      g += rgba[i + 1];
      b += rgba[i + 2];
      n++;
    }
  }
  return n
    ? { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) }
    : { r: 128, g: 128, b: 128 };
}
