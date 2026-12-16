import { describe, expect, it } from "vitest";
import { emptyBrief } from "@/lib/reels/brief";
import { byteRange } from "./range";
import { answerSchema, applyAnswer, factRows, sceneAt, type ReviewState } from "./review";

const cuts = [
  { id: "a", name: "외관", start: 0, thumb: "" },
  { id: "b", name: "단면", start: 2, thumb: "" },
];
const none: ReviewState = { okAt: null, asks: [] };
const ask = (id: string, at: number | null) => ({ do: "ask" as const, id, at, text: "1초만 더" });

describe("사장님 답", () => {
  it("같은 번호로 두 번 와도 요청은 하나", () => {
    const once = applyAnswer(none, cuts, ask("1", 2.4), "t1");
    expect(once.asks).toEqual([{ id: "1", at: 2.4, cut: "b", text: "1초만 더", sentAt: "t1" }]);
    expect(applyAnswer(once, cuts, ask("1", 2.4), "t2")).toBe(once);
  });
  it("영상 전체 요청에는 장면이 없다", () => expect(applyAnswer(none, cuts, ask("1", null), "t").asks[0].cut).toBeNull());
  it("확정은 처음 시각을 지키고, 그 뒤 수정 요청이 오면 풀린다", () => {
    const ok = applyAnswer(none, cuts, { do: "ok" }, "t1");
    expect(applyAnswer(ok, cuts, { do: "ok" }, "t2").okAt).toBe("t1");
    expect(applyAnswer(ok, cuts, ask("1", 0), "t3")).toMatchObject({ okAt: null, asks: [{ cut: "a" }] });
  });
  it("장면이 바뀌는 시각은 뒤 장면", () => expect([0, 1.9, 2, 9].map((t) => sceneAt(cuts, t))).toEqual([0, 0, 1, 1]));
  it("빈 글은 받지 않는다", () => expect(answerSchema.safeParse({ do: "ask", id: crypto.randomUUID(), at: null, text: "  " }).success).toBe(false));
  it("조건은 적은 값만", () => {
    expect(factRows({ ...emptyBrief(), product: "딸기 케이크", price: "1호 32,000원\n2호 42,000원", until: "12월 20일" })).toEqual([
      { label: "상품", value: "딸기 케이크" },
      { label: "가격", value: "1호 32,000원 · 2호 42,000원" },
      { label: "예약 마감", value: "12월 20일까지" },
    ]);
  });
});

describe("영상 나눠 받기", () => {
  it.each([
    [null, 0, 99],
    ["bytes=0-1", 0, 1],
    ["bytes=90-", 90, 99],
    ["bytes=90-500", 90, 99],
    ["bytes=-10", 90, 99],
  ])("%s", (header, start, end) => expect(byteRange(header, 100)).toEqual({ start, end }));
  it("파일 밖은 거절", () => expect(byteRange("bytes=100-", 100)).toBeNull());
});
