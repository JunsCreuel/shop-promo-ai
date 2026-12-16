const hex = (rgb: readonly number[]) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
const luma = ([r, g, b]: readonly number[]) => r * 0.299 + g * 0.587 + b * 0.114;
const DEEP = 52;
const FALLBACK = ["#222222", "#F4EDE3"];

/** 사진에서 많이 보이는 색을 글자 띠로 쓸 만큼 짙게. data = RGBA. 앞쪽이 가장 많은 색 */
export function swatchesOf(data: ArrayLike<number>): string[] {
  const bins = Array.from({ length: 12 }, () => ({ w: 0, sum: [0, 0, 0] }));
  for (let i = 0; i + 3 < data.length; i += 4) {
    const c = [data[i], data[i + 1], data[i + 2]];
    const [max, min] = [Math.max(...c), Math.min(...c)];
    const sat = max ? (max - min) / max : 0;
    if (sat < 0.3 || max < 40) continue;
    const d = max - min;
    const hue = max === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : max === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
    // 빨강(0도)이 두 칸으로 갈리지 않게 반 칸 민다
    const bin = bins[Math.floor(hue * 2 + 0.5) % 12];
    const w = sat * sat;
    bin.w += w;
    for (let k = 0; k < 3; k++) bin.sum[k] += c[k] * w;
  }
  const found = bins
    .filter((b) => b.w > 0)
    .sort((a, b) => b.w - a.w)
    .slice(0, 3)
    .map((b) => {
      const mean = b.sum.map((v) => v / b.w);
      const low = Math.min(...mean);
      // 탁해지지 않게 가장 옅은 성분을 조금 뺀 뒤 어둡게
      const pure = mean.map((v) => v - low * 0.45);
      const k = Math.min(1, DEEP / Math.max(1, luma(pure)));
      return hex(pure.map((v) => v * k));
    });
  return [...new Set([...found, ...FALLBACK])];
}
