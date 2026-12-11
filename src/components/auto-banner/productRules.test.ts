import { describe, expect, it } from "vitest";
import { fitDraft, productRule } from "./productRules";

const draft = {
  shop: "온기 베이커리",
  label: "신메뉴",
  headline: "밤 크림\n크루아상",
  points: "하루 30개 한정\n11월 한 달\n버터 듬뿍",
  price: "4,500원",
  was: "",
};

describe("홍보물 종류마다 글 양", () => {
  it("포스터는 그대로", () => {
    expect(fitDraft("a2", draft, "cafe")).toEqual(draft);
  });
  it("인스타 피드 = 제목 + 가격만 (머리글·특징 줄 뺌)", () => {
    const d = fitDraft("sns", draft, "cafe");
    expect(d.headline).toBe(draft.headline);
    expect(d.price).toBe("4,500원");
    expect(d.label).toBe("");
    expect(d.points).toBe("");
  });
  it("가격이 없으면 사장님이 적은 첫 줄 하나만", () => {
    expect(fitDraft("sns", { ...draft, price: "" }, "cafe").points).toBe("하루 30개 한정");
  });
  it("스토리 = 피드 + 행동 한 줄 (음식점·카페는 메뉴, 그 밖은 예약)", () => {
    expect(fitDraft("story", draft, "cafe").points).toBe("자세한 메뉴는 프로필 링크");
    expect(fitDraft("story", draft, "hair").points).toBe("예약은 프로필 링크에서");
  });
  it("아직 안 만든 종류도 표에 답이 있다", () => {
    expect(productRule("menu")?.renders).toBe(2);
    expect(productRule("xbanner")?.built).toBe(false);
  });
});
