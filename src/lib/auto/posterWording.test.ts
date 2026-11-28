import { describe, expect, it } from "vitest";
import { NOUN_FORM_RULE } from "./posterWording";

/** P-026 (2026-11-29 대표 "포스터에는 문장을 넣지 마"): 분석 지시에 들어갈 규칙 (바꾸기 · 판별은 posterLine.test.ts) */
describe("포스터 글 이름꼴 분석 규칙", () => {
  it("예시와 '숫자·이름·날짜 그대로'를 담는다", () => {
    expect(NOUN_FORM_RULE).toContain("이름꼴");
    expect(NOUN_FORM_RULE).toContain('"12월 1일 오픈"');
    expect(NOUN_FORM_RULE).toContain("한 글자도 바꾸지 않고");
  });
});
