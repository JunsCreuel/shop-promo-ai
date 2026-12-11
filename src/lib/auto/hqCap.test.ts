import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { capPixels } from "./imageGen";

/** P-008 P3 (요금제팀 13-2): 합친 그림 크기 상한 — 인쇄 크기(A2 300dpi)로 보내면 키운 결과가 139MP·한 번에 약 505원. 약 4.5MP 를 넘으면 줄인다 */
describe("합친 그림 크기 상한", () => {
  it("6MP(3000×2000) → 4.5MP 안으로, 비율은 그대로", async () => {
    const big = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: "#884422" },
    })
      .jpeg()
      .toBuffer();
    const out = await capPixels(big, 4_500_000);
    const m = await sharp(out).metadata();
    expect((m.width ?? 0) * (m.height ?? 0)).toBeLessThanOrEqual(4_500_000);
    expect((m.width ?? 0) / (m.height ?? 1)).toBeCloseTo(1.5, 2);
  });
  it("상한 안이면 그대로 (같은 버퍼)", async () => {
    const small = await sharp({
      create: { width: 1529, height: 2048, channels: 3, background: "#224488" },
    })
      .jpeg()
      .toBuffer();
    expect(await capPixels(small, 4_500_000)).toBe(small);
  });
});
