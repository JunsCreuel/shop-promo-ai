import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { widen } from "./widen";

/** P-027 띠 크기 (2026-12-01 팀장 결정 1번 "바탕색으로 양옆 이어 늘리기, 0원, 글자 검사 다시 안 함") */
async function solid(width: number, height: number, top: [number, number, number], bottom: [number, number, number]): Promise<Buffer> {
  // 위아래 그러데이션 바탕 + 가운데 검은 네모(글자 자리)
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    const t = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      const ink = x > width * 0.4 && x < width * 0.6 && y > height * 0.4 && y < height * 0.6;
      for (let c = 0; c < 3; c++) raw[i + c] = ink ? 0 : Math.round(top[c] + (bottom[c] - top[c]) * t);
    }
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
}
async function px(buf: Buffer, x: number, y: number): Promise<number[]> {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}
const near = (a: number[], b: number[], d = 12) => a.every((v, i) => Math.abs(v - b[i]) <= d);

describe("바탕색으로 이어 늘리기 (widen)", () => {
  it("21:9 → 4:1: 양옆을 줄마다 가장자리 색으로, 위아래 그러데이션은 이어지고 가운데 글은 그대로", async () => {
    const src = await solid(840, 360, [240, 120, 40], [250, 200, 120]);
    const out = await widen(src, { ratio: 4 });
    const m = await sharp(out).metadata();
    expect(m.width! / m.height!).toBeCloseTo(4, 1);
    expect(near(await px(out, 2, 5), [240, 121, 41])).toBe(true);
    expect(near(await px(out, m.width! - 3, m.height! - 5), [250, 198, 118])).toBe(true);
    expect(near(await px(out, Math.round(m.width! / 2), Math.round(m.height! / 2)), [0, 0, 0], 30)).toBe(true);
  });
  it("정한 픽셀 크기로 (카카오 960×300 · 배달앱 1280×560)", async () => {
    const src = await solid(840, 360, [30, 60, 200], [30, 60, 200]);
    for (const [w, h] of [[960, 300], [1280, 560]]) {
      const m = await sharp(await widen(src, { width: w, height: h })).metadata();
      expect([m.width, m.height]).toEqual([w, h]);
    }
  });
  it("16:9 → 1.5:1: 위아래로 늘린다", async () => {
    const src = await solid(800, 450, [200, 230, 250], [200, 230, 250]);
    const out = await widen(src, { ratio: 1.5 });
    const m = await sharp(out).metadata();
    expect(m.width).toBe(800);
    expect(m.width! / m.height!).toBeCloseTo(1.5, 1);
    expect(near(await px(out, 400, 2), [200, 230, 250])).toBe(true);
  });
  it("긴 변은 2048 을 넘지 않는다", async () => {
    const src = await solid(2048, 878, [10, 10, 10], [10, 10, 10]);
    const m = await sharp(await widen(src, { ratio: 4 })).metadata();
    expect(m.width).toBe(2048);
    expect(m.height).toBe(512);
  });
});
