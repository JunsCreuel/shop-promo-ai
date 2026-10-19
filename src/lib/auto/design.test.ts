import { describe, expect, it } from "vitest";
import { EXAMPLE_SPECS } from "@/components/auto-banner/bannerSpec";
import { guardNumbers } from "./design";

describe("AI 아트디렉터 숫자 지키기", () => {
  const lift = EXAMPLE_SPECS[2];
  it("자료에 있는 가격·할인율·비교 수치는 남긴다 (7만원·16만원 같은 표기 포함)", () => {
    const out = guardNumbers(lift, "두피 리프팅 첫 방문 50% 할인 16만원 → 8만원. 두피 1cm 처지면 얼굴 2.5배");
    expect(out.offer.price).toBe("80,000");
    expect(out.offer.original).toBe("160,000원");
    expect(out.offer.percent).toBe("50%");
    expect(out.info.kind).toBe("compare");
  });
  it("자료에 없는 숫자는 지운다", () => {
    const out = guardNumbers(lift, "리프팅 이벤트 해요");
    expect(out.offer.price).toBe("");
    expect(out.offer.original).toBe("");
    expect(out.offer.percent).toBe("");
    expect(out.info.kind).toBe("chips");
  });
});
