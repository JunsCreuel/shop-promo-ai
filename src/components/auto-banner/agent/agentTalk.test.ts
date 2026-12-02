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

describe("toHaeyo (말투 통일, 대표 2026-12-03)", () => {
  it("운영에서 섞여 나온 답을 해요체로", async () => {
    const { toHaeyo } = await import("./agentTalk");
    expect(toHaeyo("인쇄용은 고화질 파일이 포함돼 포스터를 인쇄하실 때 쓰시면 됩니다. 화면용은 8,900원이에요.")).toBe("인쇄용은 고화질 파일이 포함돼 포스터를 인쇄하실 때 쓰시면 돼요. 화면용은 8,900원이에요.");
  });
  it("입니다는 받침에 따라 이에요 · 예요", async () => {
    const { toHaeyo } = await import("./agentTalk");
    expect(toHaeyo("8,900원입니다.")).toBe("8,900원이에요.");
    expect(toHaeyo("포스터입니다.")).toBe("포스터예요.");
  });
  it("흔한 합쇼체 끝말", async () => {
    const { toHaeyo } = await import("./agentTalk");
    expect(toHaeyo("정리해 드리겠습니다. 만들 수 있습니다. 필요합니다. 확인해 주십시오.")).toBe("정리해 드릴게요. 만들 수 있어요. 필요해요. 확인해 주세요.");
  });
  it("해요체는 그대로", async () => {
    const { toHaeyo } = await import("./agentTalk");
    const s = "국밥 신메뉴 홍보군요. 순대국밥 9,000원으로 잡아 둘게요.";
    expect(toHaeyo(s)).toBe(s);
  });
});
