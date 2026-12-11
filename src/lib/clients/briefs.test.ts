import { describe, expect, it } from "vitest";
import { cleanSummary, nextSummary, summaryLines, talkText, talkingShown } from "./briefs";

describe("홍보물 주문서 정리본", () => {
  it("만들 것 · 제목이 없으면 정리본이 아니다", () => {
    expect(cleanSummary({ kind: "", title: "밤 라떼" })).toBeNull();
    expect(cleanSummary({ kind: "포스터", title: "" })).toBeNull();
    expect(cleanSummary(null)).toBeNull();
  });

  it("칸을 다듬고 꼭 들어갈 글은 여섯 개까지", () => {
    const s = cleanSummary({
      kind: " 포스터 ",
      title: "밤 라떼  한정",
      content: "5,800원",
      feel: "",
      use: "",
      words: ["a", "", "b", "c", "d", "e", "f", "g"],
      notes: 3,
    });
    expect(s).toMatchObject({ kind: "포스터", title: "밤 라떼 한정", notes: "" });
    expect(s?.words).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("빈 칸은 화면 줄에서 뺀다", () => {
    const s = cleanSummary({
      kind: "포스터",
      title: "밤 라떼",
      content: "",
      feel: "따뜻하게",
      use: "",
      words: [],
      notes: "",
    });
    expect(summaryLines(s!)).toEqual([
      ["만들 것", "포스터"],
      ["제목", "밤 라떼"],
      ["원하는 느낌", "따뜻하게"],
    ]);
  });

  it("전체 대화는 누가 말했는지 붙여 한 줄씩", () => {
    expect(
      talkText([
        { who: "promo", text: "어떤 홍보물로 제작을 원하시나요?", at: "" },
        { who: "owner", text: "포스터요", at: "" },
      ]),
    ).toBe("PROMO 매니저: 어떤 홍보물로 제작을 원하시나요?\n사장님: 포스터요");
  });
});

describe("주문서 → 만들기 대화 첫 부탁", async () => {
  const { briefOrder } = await import("./briefs");
  it("정리본의 칸을 한 덩이 부탁으로 (빈 칸은 뺌)", () => {
    const s = cleanSummary({
      kind: "인스타 게시물",
      title: "밤 라떼 12월 한정",
      content: "밤 라떼 5,800원, 12월 한정",
      feel: "따뜻한 겨울 느낌, 갈색 · 크림색",
      use: "인스타그램 피드",
      words: ["12월 한정"],
      notes: "",
    })!;
    expect(briefOrder(s, "가격 크게")).toBe(
      '인스타그램 피드에 쓸 인스타 게시물 "밤 라떼 12월 한정" 만들어 줘. 밤 라떼 5,800원, 12월 한정. 원하는 느낌: 따뜻한 겨울 느낌, 갈색 · 크림색. 꼭 들어갈 글: 12월 한정. 가격 크게.',
    );
  });
});

describe("nextSummary", () => {
  const a = {
    kind: "포스터",
    title: "봄 신메뉴",
    content: "",
    feel: "",
    use: "",
    words: [],
    notes: "",
  };
  const b = { ...a, feel: "파란색" };
  it("정리가 끝났으면 새 정리본", () => expect(nextSummary(a, b, b)).toEqual(b));
  it("정리본이 있었는데 이번 답이 아직이면 지우지 않고 이번에 알아낸 정리", () =>
    expect(nextSummary(a, null, b)).toEqual(b));
  it("이번에 알아낸 정리도 없으면 예전 정리본", () =>
    expect(nextSummary(a, null, null)).toEqual(a));
  it("정리본이 없던 주문서는 정리가 끝나기 전엔 비워 둠", () =>
    expect(nextSummary(null, null, b)).toBeNull());
});

describe("talkingShown", () => {
  const now = Date.parse("2026-12-10T00:00:00.000Z");
  const owner = { who: "owner" as const, text: "포스터 하나", at: "" };
  const promo = { who: "promo" as const, text: "어떤 홍보물로 제작을 원하시나요?", at: "" };
  it("사장님이 말한 최근 정리 중 주문서는 관리자 목록에", () =>
    expect(
      talkingShown(
        { status: "talking", talk: [promo, owner], updatedAt: "2026-12-05T00:00:00.000Z" },
        now,
      ),
    ).toBe(true));
  it("첫 말만 있고 사장님이 말하지 않았으면 빼기", () =>
    expect(
      talkingShown(
        { status: "talking", talk: [promo], updatedAt: "2026-12-09T00:00:00.000Z" },
        now,
      ),
    ).toBe(false));
  it("14일 넘게 멈춘 것은 빼기", () =>
    expect(
      talkingShown(
        { status: "talking", talk: [promo, owner], updatedAt: "2026-11-20T00:00:00.000Z" },
        now,
      ),
    ).toBe(false));
  it("맡긴 주문서는 여기 해당 없음", () =>
    expect(
      talkingShown(
        { status: "review", talk: [promo, owner], updatedAt: "2026-12-09T00:00:00.000Z" },
        now,
      ),
    ).toBe(false));
});
