import { describe, expect, it } from "vitest";
import { DEFAULT_AI_DATA, copyGuide } from "./references";

/** 관리자 AI 자료 "요즘 광고 말투 예시"(ai.copies) — 2026-11-28 P-018: 분석 추천 문구가 예시의 칭찬·분위기 줄을 따라 하지 않게 (카피·디자인 기준집 3장 "가게 고유 정보 없음") */
describe("광고 말투 예시", () => {
  const withCopies = (copies: { text: string; tag: string }[]) => ({ ...DEFAULT_AI_DATA, copies });

  it("예시가 없으면 아무것도 붙이지 않는다 (2026-11-28 운영 값 0개)", () => {
    expect(copyGuide(DEFAULT_AI_DATA)).toBe("");
  });

  it("숫자·양·시간 같은 사실이 없는 칭찬·분위기 예시는 넣지 않는다", () => {
    const g = copyGuide(
      withCopies([
        { text: "얼마나 味쳤는지 감도안옴", tag: "고깃집" },
        { text: "입안 가득 행복", tag: "" },
        { text: "오늘 단 30그릇, 다 팔리면 끝", tag: "음식점" },
      ]),
    );
    expect(g).not.toContain("味쳤는지");
    expect(g).not.toContain("입안 가득 행복");
    expect(g).toContain("- 오늘 단 30그릇, 다 팔리면 끝 (음식점)");
    expect(copyGuide(withCopies([{ text: "입안 가득 행복", tag: "" }]))).toBe("");
  });

  it("말투·길이만 참고하고 칭찬·분위기 문장은 따라 쓰지 않는다고 적는다", () => {
    const g = copyGuide(withCopies([{ text: "오늘 단 30그릇, 다 팔리면 끝", tag: "음식점" }]));
    expect(g).toContain("말투와 길이만 참고합니다");
    expect(g).toContain("칭찬·분위기 문장은 따라 쓰지 않고");
    expect(g).not.toContain("말장난 방식만 빌려");
  });
});
