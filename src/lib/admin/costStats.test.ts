import { describe, expect, it } from "vitest";
import { meterBucket, summarizeCost } from "./costStats";

const meter = (claudeCalls: number, falImages: number) => ({
  claude: { calls: claudeCalls, input: 2776 * claudeCalls, output: 120 * claudeCalls, cacheRead: 0, cacheWrite: 0, usd: 0.0068 * claudeCalls },
  fal: { calls: falImages, images: falImages, usd: 0.15 * falImages },
});

describe("meterBucket", () => {
  it("요청 하나를 더할 칸으로 바꾼다 (결과 · 관리자 여부 포함)", () => {
    const b = meterBucket(meter(2, 2), "ok", true);
    expect(b).toMatchObject({ n: 1, staff: 1, ok: 1, falImages: 2, claudeCalls: 2, claudeIn: 5552, claudeOut: 240 });
    expect(b.fail).toBeUndefined();
    expect(b.falUsd).toBeCloseTo(0.3);
  });
});

describe("summarizeCost", () => {
  // 2026-11-24 첫 측정과 같은 모양: 분석 1번 + 4칸 중 한 칸만 두 번 그림
  const day = {
    cost: {
      analyze: { n: 1, ok: 1, claudeCalls: 1, claudeUsd: 0.03709 },
      full: { n: 4, ok: 4, falImages: 5, claudeCalls: 5, claudeUsd: 0.03335, falUsd: 0.75 },
    },
    costLook: {
      glyph: { n: 1, ok: 1, falImages: 2, claudeUsd: 0.01304, falUsd: 0.3 },
      block: { n: 1, ok: 1, falImages: 1, claudeUsd: 0.00671, falUsd: 0.15 },
    },
  };

  it("칸당 그림 수 · 통과율 · 손님에게 간 그림 한 장 원가", () => {
    const s = summarizeCost([day], 1450);
    expect(s.analyze.n).toBe(1);
    expect(s.analyze.avgWon).toBe(54);
    expect(s.full.rendersPerCell).toBeCloseTo(1.25);
    expect(s.full.passRate).toBe(1);
    expect(s.full.wonPerDelivered).toBe(284);
    expect(s.totalWon).toBe(54 + 1136);
    // 4장 건 = 분석 + 손님에게 간 그림 4장
    expect(s.orderOf4Won).toBe(54 + 4 * 284);
  });

  it("디자인별: 많이 쓴 순, 다시 그린 비율이 보인다", () => {
    const s = summarizeCost([day], 1450);
    expect(s.looks.map((l) => l.look)).toEqual(["glyph", "block"]);
    expect(s.looks[0].rendersPerCell).toBe(2);
  });

  it("탈락한 칸 원가도 손님에게 간 그림에 나눠 얹는다", () => {
    const s = summarizeCost([{ cost: { full: { n: 2, ok: 1, fail: 1, falImages: 3, falUsd: 0.45 } }, costLook: {} }], 1450);
    expect(s.full.passRate).toBe(0.5);
    expect(s.full.wonPerDelivered).toBe(653);
  });

  it("기록이 없으면 0 과 null", () => {
    const s = summarizeCost([{ cost: {}, costLook: {} }], 1450);
    expect(s.full.n).toBe(0);
    expect(s.full.rendersPerCell).toBeNull();
    expect(s.full.wonPerDelivered).toBeNull();
    expect(s.orderOf4Won).toBeNull();
  });
});
