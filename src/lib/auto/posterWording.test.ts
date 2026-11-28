import { describe, expect, it } from "vitest";
import { NOUN_FORM_RULE, endsSentence } from "./posterWording";

/** P-026 (2026-11-29 대표 "포스터에는 문장을 넣지 마") */
describe("포스터 글 문장 끝맺음", () => {
  it("문장 끝맺음 줄을 알아본다 (끝 문장부호 무시)", () => {
    for (const t of ["새로 나왔어요", "새로 나왔어요.", "예약 받아요", "오픈해요", "할인합니다", "포장 돼요", "오늘까지예요!", "맛있다", "준비했다", "놓치지 마세요"]) expect(endsSentence(t), t).toBe(true);
  });
  it("이름꼴 줄은 문장이 아님 (요·다로 끝나는 이름말 포함)", () => {
    for (const t of ["신메뉴 쯔유 오뎅탕", "2,000원", "예약 필요", "주요 메뉴", "바다", "오늘의 바다", "12월 1일 오픈", "필라테스 요가"]) expect(endsSentence(t), t).toBe(false);
  });
  it("분석 지시에 들어갈 규칙은 예시와 '숫자·이름·날짜 그대로'를 담는다", () => {
    expect(NOUN_FORM_RULE).toContain("이름꼴");
    expect(NOUN_FORM_RULE).toContain('"12월 1일 오픈"');
    expect(NOUN_FORM_RULE).toContain("한 글자도 바꾸지 않고");
  });
});
