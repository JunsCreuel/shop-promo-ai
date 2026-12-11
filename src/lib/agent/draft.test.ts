import { describe, expect, it } from "vitest";
import { DraftInput, draftSummary, draftTexts } from "./draft";

describe("시안 바로 만들기 입력", () => {
  it("빈 칸은 기본값, 모르는 칸은 거절", () => {
    expect(DraftInput.parse({ title: "겨울 커트", headline: "겨울 커트 할인" })).toMatchObject({ points: [], price: "", was: "", aspect: "4:5", wish: "" });
    expect(DraftInput.safeParse({ title: "a", headline: "b", extra: 1 }).success).toBe(false);
    expect(DraftInput.safeParse({ title: "a", headline: "b", points: ["1", "2", "3"] }).success).toBe(false);
  });

  it("그림에 넣을 글: 제목 두 줄까지 · 특징 · 가격 · 정가 · 가게 이름", () => {
    const d = DraftInput.parse({ title: "t", headline: "겨울 커트\n특가\n셋째 줄", points: ["예약 필수"], price: "15,000원", was: "20,000원" });
    expect(draftTexts(d, " 봄날미용실 ")).toEqual(["겨울 커트", "특가", "예약 필수", "15,000원", "20,000원", "봄날미용실"]);
  });

  it("확인 카드에는 넣을 글과 가격이 그대로 보인다", () => {
    const d = DraftInput.parse({ title: "t", headline: "겨울 커트\n특가", price: "15,000원", was: "20,000원", aspect: "3:4" });
    expect(draftSummary(d)).toBe("시안 만들기 (포스터): 겨울 커트 특가 / 20,000원 → 15,000원");
  });
});
