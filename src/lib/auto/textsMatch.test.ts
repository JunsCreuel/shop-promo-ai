import { describe, expect, it } from "vitest";
import { feedTextsMatch } from "./textsMatch";

describe("그림 글자 대조", () => {
  const expected = [
    "라온 에스테틱",
    "피부가 쉬는 시간",
    "수분 관리",
    "60,000원",
    "20%",
    "48,000원",
    "12월 1일 ~ 12월 31일",
  ];

  it("넣은 글이 모두 있으면 통과 (띄어쓰기·줄 나눔은 안 봄)", () => {
    const seen = expected.flatMap((t) => (t === "피부가 쉬는 시간" ? ["피부가", "쉬는시간"] : [t]));
    expect(feedTextsMatch(expected, seen).ok).toBe(true);
  });

  it("가격이 다르게 그려지면 실패", () => {
    const seen = expected.map((t) => (t === "48,000원" ? "38,000원" : t));
    const r = feedTextsMatch(expected, seen);
    expect(r.ok).toBe(false);
    expect(r.missing).toContain("48,000원");
  });

  it("넣지 않은 숫자(지어낸 할인율 등)가 생기면 실패", () => {
    const r = feedTextsMatch(expected, [...expected, "오늘만 50% 추가"]);
    expect(r.ok).toBe(false);
    expect(r.extraNumbers).toEqual(["50"]);
  });
});
