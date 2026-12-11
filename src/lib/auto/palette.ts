import sharp from "sharp";

/**
 * 그림에서 많이 쓴 색 몇 개 (#RRGGBB) — "색이 좋아" 따라 그리기 (P-024, 2026-11-29).
 * 그림을 그대로 넘기면 그 안의 옛 글까지 따라 그리므로(시험), 색만 뽑아 지시문에 적는다.
 * 작게 줄여 색을 8단계로 묶어 세고, 많은 순서로 서로 충분히 다른 색만 고른다.
 */
export async function topColors(buf: Buffer, n = 4): Promise<string[]> {
  // 가까운 화소로 줄인다 — 섞어 줄이면 경계에 없던 중간색이 생겨 한 색으로 셈
  const { data, info } = await sharp(buf)
    .resize(48, 64, { fit: "fill", kernel: "nearest" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const groups = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += info.channels) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const c = groups.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    c.n++;
    c.r += r;
    c.g += g;
    c.b += b;
    groups.set(key, c);
  }
  const picked: number[][] = [];
  for (const c of [...groups.values()].sort((a, b) => b.n - a.n)) {
    const rgb = [c.r / c.n, c.g / c.n, c.b / c.n];
    if (
      picked.every(
        (p) => Math.abs(p[0] - rgb[0]) + Math.abs(p[1] - rgb[1]) + Math.abs(p[2] - rgb[2]) > 60,
      )
    )
      picked.push(rgb);
    if (picked.length >= n) break;
  }
  return picked.map(
    (c) =>
      `#${c
        .map((v) => Math.round(v).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()}`,
  );
}
