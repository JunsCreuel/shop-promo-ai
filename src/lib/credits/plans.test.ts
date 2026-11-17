import { describe, expect, it } from "vitest";
import { CREDIT_COST, PLAN_CARDS, SINGLE_PURCHASES, bundleCredits } from "./plans";

/**
 * 요금제 표가 서로 맞는지 (2026-11-17 전체 렌더에 맞춰 수정 횟수를 줄이면서):
 * 한 달 크레딧 = 꾸러미 합, 건당 구매 크레딧 = 배너 1장 + 수정 횟수 (+ 인쇄용 고화질), 추가 크레딧은 요금제보다 크레딧 단가가 비쌈.
 */
describe("요금제 표", () => {
  it.each(PLAN_CARDS.map((p) => [p.name, p] as const))("%s: 한 달 크레딧 = 꾸러미 합", (_, p) => {
    expect(p.credits).toBe(bundleCredits(p.bundle));
  });

  it("건당 구매 크레딧 = 배너 1장 + 적힌 수정 횟수 (+ 인쇄용 고화질 한 번)", () => {
    for (const s of SINGLE_PURCHASES) {
      const edits = Number(/수정 (\d+)번/.exec(s.lines.join(" "))?.[1] ?? 0);
      const upscale = s.id === "single_print" ? CREDIT_COST.upscale : 0;
      expect(s.credits).toBe(CREDIT_COST.analyze + edits * CREDIT_COST.edit + upscale);
    }
  });

  it("추가 1,000크레딧은 그 요금제보다 크레딧 단가가 비싸다", () => {
    for (const p of PLAN_CARDS) {
      if (!p.topUp) continue;
      expect(p.topUp / 1000).toBeGreaterThan(p.price / p.credits);
    }
  });
});
