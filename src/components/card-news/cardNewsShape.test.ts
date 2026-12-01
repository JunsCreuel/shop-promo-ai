import { describe, expect, it } from "vitest";
import { recommendPages } from "./cardNewsShape";

describe("알맞은 장 수 (대표 \"중간에 여행 전 체크 이건 뭐야\" — 채우기 장 대신 내용만큼)", () => {
  it("여행: 표지 + 들른 곳마다 한 장 + 마무리 (+ 이벤트)", () => {
    expect(recommendPages("travel", { spots: "안목해변 — 노을, 오죽헌 — 산책길, 중앙시장 — 닭강정" })).toBe(5);
    expect(recommendPages("travel", { spots: "안목해변\n오죽헌", event: "넣지 않아요" })).toBe(4);
    expect(recommendPages("travel", { spots: "안목해변\n오죽헌", event: "태그하면 커피 쿠폰" })).toBe(5);
  });
  it("3장 아래 · 8장 위로는 가지 않음", () => {
    expect(recommendPages("travel", { spots: "" })).toBe(3);
    expect(recommendPages("food", { menu: "국밥,수육,순대,만두,냉면,비빔밥,파전", good: "좋아요" })).toBe(8);
  });
});
