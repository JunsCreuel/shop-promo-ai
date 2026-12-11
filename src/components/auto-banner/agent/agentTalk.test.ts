import { describe, expect, it } from "vitest";
import { checkReply, serviceFacts } from "./agentTalk";
import { CARDS_OPEN, COUPON_OPEN, MENU_OPEN } from "../productRules";

describe("serviceFacts", () => {
  const f = serviceFacts();
  it("요금과 상품을 코드 표에서 넣는다", () => {
    expect(f).toContain("8,900원");
    expect(f).toContain("12,900원");
    expect(f).toContain("포스터");
    expect(f).toContain("음식점");
  });
  it("메뉴판 · 쿠폰 · 카드뉴스는 여닫이 표(productRules)대로 말한다", () => {
    const row = (head: string) => f.split("\n").find((l) => l.includes(head)) ?? "";
    for (const [name, open] of [
      ["메뉴판", MENU_OPEN],
      ["쿠폰", COUPON_OPEN],
      ["카드뉴스", CARDS_OPEN],
    ] as const) {
      expect(row(open ? "지금 만들 수 있는 것" : "준비 중인 것")).toContain(name);
      expect(row(open ? "준비 중인 것" : "지금 만들 수 있는 것")).not.toContain(name);
    }
    expect(row("준비 중인 것")).toContain("상세페이지");
  });
});

describe("checkReply", () => {
  const facts = serviceFacts();
  it("사장님 글에 있는 숫자는 통과", () => {
    expect(
      checkReply("국밥 9,000원 신메뉴 홍보로 잡아 둘게요.", ["국밥 신메뉴 9000원"], facts),
    ).toBe("국밥 9,000원 신메뉴 홍보로 잡아 둘게요.");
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
    expect(
      toHaeyo(
        "인쇄용은 고화질 파일이 포함돼 포스터를 인쇄하실 때 쓰시면 됩니다. 화면용은 8,900원이에요.",
      ),
    ).toBe(
      "인쇄용은 고화질 파일이 포함돼 포스터를 인쇄하실 때 쓰시면 돼요. 화면용은 8,900원이에요.",
    );
  });
  it("입니다는 받침에 따라 이에요 · 예요", async () => {
    const { toHaeyo } = await import("./agentTalk");
    expect(toHaeyo("8,900원입니다.")).toBe("8,900원이에요.");
    expect(toHaeyo("포스터입니다.")).toBe("포스터예요.");
  });
  it("흔한 합쇼체 끝말", async () => {
    const { toHaeyo } = await import("./agentTalk");
    expect(toHaeyo("정리해 드리겠습니다. 만들 수 있습니다. 필요합니다. 확인해 주십시오.")).toBe(
      "정리해 드릴게요. 만들 수 있어요. 필요해요. 확인해 주세요.",
    );
  });
  it("해요체는 그대로", async () => {
    const { toHaeyo } = await import("./agentTalk");
    const s = "국밥 신메뉴 홍보군요. 순대국밥 9,000원으로 잡아 둘게요.";
    expect(toHaeyo(s)).toBe(s);
  });
});

describe("고치기 (에이전트 고도화 2026-12-03)", () => {
  it("checkChanges: 글에 있는 숫자 · 이름만, 칸은 표에 있는 것만", async () => {
    const { checkChanges } = await import("./agentTalk");
    expect(checkChanges([{ field: "price", value: "9,500원" }], "가격 9500원으로 바꿔 줘")).toEqual(
      [{ field: "price", value: "9500" }],
    );
    expect(checkChanges([{ field: "price", value: "9900" }], "가격 좀 올려 줘")).toEqual([]);
    expect(
      checkChanges([{ field: "shopName", value: "온기국밥" }], "가게 이름 온기 국밥으로"),
    ).toEqual([{ field: "shopName", value: "온기국밥" }]);
    expect(checkChanges([{ field: "shopName", value: "행복식당" }], "가게 이름 바꿔 줘")).toEqual(
      [],
    );
    expect(checkChanges([{ field: "address", value: "부산" }], "주소 부산")).toEqual([]);
  });
  it("changeNote: 바꾼 것만 우리 말로 (받침에 맞는 으로 · 로)", async () => {
    const { changeNote } = await import("./agentTalk");
    expect(changeNote([{ field: "price", value: "9500" }])).toBe("가격을 9,500원으로 바꿨어요.");
    expect(
      changeNote([
        { field: "shopName", value: "온기카페" },
        { field: "date", value: "12월 3일" },
      ]),
    ).toBe("가게 이름을 온기카페로, 날짜를 12월 3일로 바꿨어요.");
    expect(changeNote([{ field: "benefit", value: "20%" }])).toBe("혜택을 20%로 바꿨어요.");
    expect(changeNote([])).toBe("");
  });
  it("orderSummary: 빈 칸은 빼고, 가격은 원 단위로", async () => {
    const { orderSummary } = await import("./agentTalk");
    expect(
      orderSummary({
        goods: "포스터",
        name: "온기국밥",
        menu: "순대국밥",
        price: "9000",
        benefit: "",
      }),
    ).toBe("상품: 포스터\n가게 이름: 온기국밥\n메뉴: 순대국밥\n가격: 9,000원");
  });
});
