import { describe, expect, it } from "vitest";
import { cutSaid, priceCut } from "./priceCut";

/** P-029 A 후속 3 (2026-12-01 운영 "순대국밥 9,000원에서 8,000원으로 내렸어요 포스터"): 가격을 내린 글도 할인으로 본다 — 판단은 이 한 곳 */
describe("정가 → 판매가 (priceCut)", () => {
  it("'A원 → B원' · 'A원에서 B원으로' (A > B)", () => {
    expect(priceCut(["순대국밥 9,000원에서 8,000원으로 내렸어요"])).toEqual({ was: "9,000", now: "8,000" });
    expect(priceCut(["9,000원 → 8,000원"])).toEqual({ was: "9,000", now: "8,000" });
    expect(priceCut(["8,000원 → 9,000원"])).toBeNull();
  });
  it("가격을 내렸다는 말도 할인을 말한 것", () => {
    expect(cutSaid("순대국밥 9,000원에서 8,000원으로 내렸어요")).toBe(true);
    expect(cutSaid("아메리카노 가격 인하")).toBe(true);
    expect(cutSaid("신규 등록하면 PT 2회 무료")).toBe(false);
  });
});
