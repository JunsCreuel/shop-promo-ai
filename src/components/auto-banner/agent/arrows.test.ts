import { describe, expect, it } from "vitest";
import { arrowIn, carryStory, passOn, storyOf, takePassed } from "./arrows";

describe("에이전트 하나 → 카드뉴스 · 블로그 · 포스터 (arrows)", () => {
  it.each([
    ["겨울 코트 관리법 카드뉴스 만들어 줘", "cards"],
    ["인스타 카드뉴스로 만들어 주세요", "cards"],
    ["겨울 코트 오래 입는 법 카드뉴스", "cards"],
    ["이걸로 카드뉴스도", "cards"],
    ["포스터 말고 카드뉴스로 해 줘", "cards"],
    ["이 내용으로 블로그 글도 써 줘", "blog"],
    ["이걸로 포스터도 만들어 줘", "promo"],
    ["블로그 리뷰 이벤트 포스터 만들어 줘", "promo"],
    ["카드뉴스 말고 전단지로 만들어 줘", "promo"],
  ])("%s → %s", (text, to) => expect(arrowIn(text)).toBe(to));

  it.each([
    "카드뉴스는 얼마예요?",
    "카드뉴스 만들 수 있어요?",
    "포스터 잘 만드는 법을 알려 주고 싶어",
    "벽에 붙인 포스터",
    "말차라떼 5800원 새로 나왔어요",
    "블로그 리뷰 쓰면 음료 무료",
  ])("부탁이 아님: %s", (text) => expect(arrowIn(text)).toBeNull());

  it("이야기가 없는 부탁에는 하던 이야기를 붙인다", () => {
    expect(storyOf("이걸로 카드뉴스도 만들어 줘")).toBe("");
    expect(carryStory("cards", "이걸로 카드뉴스도 만들어 줘", "말차라떼 · 5,800원")).toBe(
      "이걸로 카드뉴스도 만들어 줘\n말차라떼 · 5,800원",
    );
    expect(carryStory("cards", "니트 빨래법 카드뉴스 만들어 줘", "말차라떼")).toBe(
      "니트 빨래법 카드뉴스 만들어 줘",
    );
    expect(
      carryStory("promo", "이걸로 전단지도 만들어 줘", "겨울 코트 관리법 카드뉴스 만들어 줘"),
    ).toBe("겨울 코트 관리법 전단지 만들어 줘");
  });

  it("포스터에는 이미 만든 글의 짧은 줄도 들고 간다", () => {
    expect(
      carryStory("promo", "이걸로 포스터도 만들어 줘", "원두 보관법 카드뉴스 만들어 줘", [
        "밀폐 용기에 담기",
        "햇빛 피하기",
      ]),
    ).toBe("원두 보관법: 밀폐 용기에 담기, 햇빛 피하기 포스터 만들어 줘");
  });

  it("건넨 말은 그 대화가 한 번만 받는다", () => {
    passOn("cards", "코트 관리법");
    expect(takePassed("promo")).toBe("");
    expect(takePassed("cards")).toBe("코트 관리법");
    expect(takePassed("cards")).toBe("");
  });
});
