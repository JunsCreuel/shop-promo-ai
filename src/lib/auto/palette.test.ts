import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { topColors } from "./palette";

/** P-024 "색이 좋아": 고른 시안에서 많이 쓴 색만 뽑는다 (그림은 넘기지 않음) */
describe("시안 색 뽑기", () => {
  it("넓게 쓴 색부터, 서로 비슷한 색은 하나로", async () => {
    // 위 절반 진한 빨강 · 아래 1/3 크림 · 나머지 검정에 가까운 갈색 + 빨강과 거의 같은 띠
    const w = 60,
      h = 80;
    const px = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c =
          y < 40
            ? x < 5
              ? [178, 36, 20]
              : [170, 34, 17]
            : y < 66
              ? [242, 232, 213]
              : [30, 26, 23];
        px.set(c, (y * w + x) * 3);
      }
    const png = await sharp(px, { raw: { width: w, height: h, channels: 3 } })
      .png()
      .toBuffer();
    const colors = await topColors(png, 4);
    expect(colors).toHaveLength(3);
    expect(colors[0]).toMatch(/^#A[A-F0-9]2[0-9A-F]1[0-9A-F]$/);
    expect(colors[1]).toBe("#F2E8D5");
    expect(colors[2]).toBe("#1E1A17");
  });
});
