import { describe, expect, it } from "vitest";
import { verdictOf } from "./edit";

/** 디자인 검수 판정 읽기: 통과 여부와 문제 종류만 너그럽게 받는다 */
describe("검수 판정", () => {
  it("통과 여부와 정해 둔 문제 종류만 받는다", () => {
    expect(
      verdictOf({ ready: false, flaws: ["overlap", "contrast", "overlap", "지어낸 종류"] }),
    ).toEqual({ ready: false, flaws: ["overlap", "contrast"] });
    expect(verdictOf({ ready: true, flaws: [] })).toEqual({ ready: true, flaws: [] });
  });

  it("판정이 없거나 모양이 틀리면 '판정 없음'으로 둔다 (검수 자체는 막지 않는다)", () => {
    expect(verdictOf({ summary: "제목을 키웠어요" })).toEqual({ ready: null, flaws: [] });
    expect(verdictOf({ ready: "yes", flaws: "overlap" })).toEqual({ ready: null, flaws: [] });
    expect(verdictOf(null)).toEqual({ ready: null, flaws: [] });
  });
});
