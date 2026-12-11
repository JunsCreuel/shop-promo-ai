import { describe, expect, it } from "vitest";
import { industryFit, fitDesign } from "./industryFit";

/** 자유 디자인 (2026-11-20 사용자 "업종별 기법을 나눠서 어울리는 것·어울리지 않는 기준을 둬서 제약을 주고 그 틀 안에서 설계") */
describe("업종별 어울림 기준", () => {
  it("업종 이름(영어·한글)으로 묶음을 찾는다", () => {
    expect(industryFit("korean bbq restaurant").id).toBe("food");
    expect(industryFit("fried chicken").id).toBe("food");
    // 2026-11-25 버그: "bar" 단어 경계 자리에 백스페이스 문자가 들어가 술집을 못 알아봄 (11-20 부터)
    expect(industryFit("cocktail bar").id).toBe("food");
    expect(industryFit("barbecue").id).not.toBe("hair");
    expect(industryFit("카페").id).toBe("cafe");
    expect(industryFit("bakery").id).toBe("cafe");
    expect(industryFit("skin care aesthetic").id).toBe("beauty");
    expect(industryFit("nail salon").id).toBe("beauty");
    expect(industryFit("hair salon").id).toBe("hair");
    expect(industryFit("barber shop").id).toBe("hair");
    expect(industryFit("미용실").id).toBe("hair");
    expect(industryFit("pilates studio").id).toBe("fitness");
    expect(industryFit("english academy").id).toBe("academy");
    expect(industryFit("").id).toBe("general");
  });

  it("묶음마다 어울리는 것과 피할 것이 둘 다 있다", () => {
    for (const ind of [
      "food",
      "cafe",
      "skin",
      "hair",
      "pilates",
      "academy",
      "flower",
      "pet grooming",
      "dental clinic",
      "",
    ]) {
      const f = industryFit(ind);
      expect(f.suits.length, ind).toBeGreaterThanOrEqual(3);
      expect(f.avoid.length, ind).toBeGreaterThanOrEqual(3);
    }
  });

  it("지시문 = 스스로 짜임을 고르되 어울리는 것 안에서, 피할 것은 금지", () => {
    const lines = fitDesign("korean restaurant").join("\n");
    expect(lines).toContain("Design freedom");
    expect(lines).toContain("Suits this kind of shop");
    expect(lines).toContain("Never use for this kind of shop");
    expect(lines).toContain(industryFit("korean restaurant").avoid[0]);
  });
});
