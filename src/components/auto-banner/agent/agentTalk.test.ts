import { describe, expect, it } from "vitest";
import { checkReply, serviceFacts } from "./agentTalk";

describe("serviceFacts", () => {
  const f = serviceFacts();
  it("요금과 상품을 코드 표에서 넣는다", () => {
    expect(f).toContain("8,900원");
    expect(f).toContain("12,900원");
    expect(f).toContain("포스터");
    expect(f).toContain("음식점");
  });
});

describe("checkReply", () => {
  const facts = serviceFacts();
  it("사장님 글에 있는 숫자는 통과", () => {
    expect(checkReply("국밥 9,000원 신메뉴 홍보로 잡아 둘게요.", ["국밥 신메뉴 9000원"], facts)).toBe("국밥 9,000원 신메뉴 홍보로 잡아 둘게요.");
  });
  it("사실표 가격은 통과", () => {
    expect(checkReply("화면용은 8,900원이에요.", ["얼마예요?"], facts)).toContain("8,900원");
  });
  it("지어낸 숫자는 버린다", () => {
    expect(checkReply("20% 할인으로 넣을게요.", ["국밥 신메뉴"], facts)).toBe("");
  });
  it("AI 말은 버린다", () => {
    expect(checkReply("AI가 만들어 드려요.", ["뭐예요"], facts)).toBe("");
  });
  it("너무 길면 버린다", () => {
    expect(checkReply("가".repeat(200), [], facts)).toBe("");
  });
});
