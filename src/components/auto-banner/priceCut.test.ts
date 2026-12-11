import { describe, expect, it } from "vitest";
import { cutSaid, priceCut } from "./priceCut";

/** P-029 A 후속 3 (2026-12-01 운영 "순대국밥 9,000원에서 8,000원으로 내렸어요 포스터"): 가격을 내린 글도 할인으로 본다 — 판단은 이 한 곳 */
describe("정가 → 판매가 (priceCut)", () => {
  it("'A원 → B원' · 'A원에서 B원으로' (A > B)", () => {
    expect(priceCut(["순대국밥 9,000원에서 8,000원으로 내렸어요"])).toEqual({
      was: "9,000",
      now: "8,000",
    });
    expect(priceCut(["9,000원 → 8,000원"])).toEqual({ was: "9,000", now: "8,000" });
    expect(priceCut(["8,000원 → 9,000원"])).toBeNull();
  });
  it("가격을 내렸다는 말도 할인을 말한 것", () => {
    expect(cutSaid("순대국밥 9,000원에서 8,000원으로 내렸어요")).toBe(true);
    expect(cutSaid("아메리카노 가격 인하")).toBe(true);
    expect(cutSaid("신규 등록하면 PT 2회 무료")).toBe(false);
  });
});

describe("priceCut 기존가 말 (2026-12-07 에스테틱 시험)", () => {
  it("기존가 13만원 … 50% 할인해 65,000원 → 130,000 → 65,000", () => {
    expect(
      priceCut([
        "에스테틱 두피관리 할인 안내. 기존가 13만원, 연말 할인 이벤트로 50% 할인해 65,000원 포스터 만들어 줘",
      ]),
    ).toEqual({ was: "130,000", now: "65,000" });
  });
  it("정가 말이 없으면 잡지 않는다", () => {
    expect(priceCut(["두피관리 13만원, 할인해 65,000원"])).toBeNull();
  });
});
