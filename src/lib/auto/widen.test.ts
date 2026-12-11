import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { widen } from "./widen";

/** P-027 띠 크기 (2026-12-01 팀장 결정 1번 "바탕색으로 양옆 이어 늘리기, 0원, 글자 검사 다시 안 함") */
async function solid(
  width: number,
  height: number,
  top: [number, number, number],
  bottom: [number, number, number],
): Promise<Buffer> {
  // 위아래 그러데이션 바탕 + 가운데 검은 네모(글자 자리)
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    const t = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      const ink = x > width * 0.4 && x < width * 0.6 && y > height * 0.4 && y < height * 0.6;
      for (let c = 0; c < 3; c++)
        raw[i + c] = ink ? 0 : Math.round(top[c] + (bottom[c] - top[c]) * t);
    }
  }
  return sharp(raw, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 95 })
    .toBuffer();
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
    expect(
      near(await px(out, Math.round(m.width! / 2), Math.round(m.height! / 2)), [0, 0, 0], 30),
    ).toBe(true);
  });
  it("정한 픽셀 크기로 (카카오 960×300 · 배달앱 1280×560)", async () => {
    const src = await solid(840, 360, [30, 60, 200], [30, 60, 200]);
    for (const [w, h] of [
      [960, 300],
      [1280, 560],
    ]) {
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
  // 2026-12-01 PC 메인 실제 시험: 그림 엔진이 "좌우 10% 빈 바탕"을 연한 띠로 그림 → 띠를 바깥으로 이어 칠해 경계가 또렷
  it("위아래 전체에 걸친 가장자리 띠는 잘라 내고 안쪽 바탕색으로 늘린다", async () => {
    const W = 840,
      H = 360,
      band = 50;
    const raw = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 3;
        const edge = x < band || x >= W - band;
        const ink = x > 380 && x < 460 && y > 150 && y < 210;
        const c = ink ? [0, 0, 0] : edge ? [255, 207, 187] : [255, 150, 125];
        raw[i] = c[0];
        raw[i + 1] = c[1];
        raw[i + 2] = c[2];
      }
    const src = await sharp(raw, { raw: { width: W, height: H, channels: 3 } })
      .jpeg({ quality: 95 })
      .toBuffer();
    const out = await widen(src, { ratio: 4 });
    const m = await sharp(out).metadata();
    expect(m.width! / m.height!).toBeCloseTo(4, 1);
    // 늘린 자리 · 예전 띠 자리 모두 안쪽 바탕색 (연한 띠 색이 아님)
    expect(near(await px(out, 3, 100), [255, 150, 125], 16)).toBe(true);
    expect(near(await px(out, m.width! - 4, 100), [255, 150, 125], 16)).toBe(true);
  });
  it("가장자리 가까운 글자(일부 줄만 다름)는 띠로 보지 않고 자르지 않는다", async () => {
    const W = 840,
      H = 360;
    const raw = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 3;
        const ink = x > 40 && x < 300 && y > 120 && y < 220;
        const c = ink ? [0, 0, 0] : [30, 60, 200];
        raw[i] = c[0];
        raw[i + 1] = c[1];
        raw[i + 2] = c[2];
      }
    const src = await sharp(raw, { raw: { width: W, height: H, channels: 3 } })
      .jpeg({ quality: 95 })
      .toBuffer();
    const out = await widen(src, { ratio: 4 });
    const m = await sharp(out).metadata();
    // 글자 덩어리는 그대로 (가운데 정렬된 원본 안 왼쪽 + 41px 쯤 = 검정)
    const padL = Math.floor((Math.round(H * 4) - W) / 2) * (m.width! / Math.round(H * 4));
    expect(
      near(
        await px(
          out,
          Math.round(padL + 60 * (m.width! / Math.round(H * 4))),
          Math.round(170 * (m.height! / H)),
        ),
        [0, 0, 0],
        40,
      ),
    ).toBe(true);
  });
  it("비율 차이가 5% 아래면 잘라 맞춘다 (아래 가장자리까지 닿은 음식이 번지지 않게)", async () => {
    // 21:9 그림 아래 10% 가 빨강 (가장자리까지 닿은 음식 자리)
    const W = 840,
      H = 360;
    const raw = Buffer.alloc(W * H * 3);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 3;
        const c = y >= H * 0.9 ? [220, 30, 30] : [20, 40, 90];
        raw[i] = c[0];
        raw[i + 1] = c[1];
        raw[i + 2] = c[2];
      }
    const src = await sharp(raw, { raw: { width: W, height: H, channels: 3 } })
      .jpeg({ quality: 95 })
      .toBuffer();
    const out = await widen(src, { width: 1280, height: 560 });
    const m = await sharp(out).metadata();
    expect([m.width, m.height]).toEqual([1280, 560]);
    expect(near(await px(out, 640, 556), [220, 30, 30], 30)).toBe(true);
    expect(near(await px(out, 640, 4), [20, 40, 90], 20)).toBe(true);
  });
});
