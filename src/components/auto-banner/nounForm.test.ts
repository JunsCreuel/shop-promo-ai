import { describe, expect, it } from "vitest";
import { nounForm } from "./nounForm";

/** P-026 (2026-11-29 대표 "포스터에는 문장을 넣지 마 (새로 나왔어요. ~했어요. ~에요. 이런 거 넣지 마)") */
describe("포스터 글 이름꼴로", () => {
  it("문장 끝맺음을 이름꼴로 — 숫자·이름·날짜는 그대로", () => {
    expect(nounForm("쯔유 오뎅탕 2,000원 새로 나왔어요")).toBe("신메뉴 쯔유 오뎅탕 2,000원");
    expect(nounForm("해물 순두부찌개 새로 나왔어요.")).toBe("신메뉴 해물 순두부찌개");
    expect(nounForm("회식 20명까지 예약 받아요")).toBe("회식 20명까지 예약 가능");
    expect(nounForm("12월 1일 오픈해요")).toBe("12월 1일 오픈");
    expect(nounForm("11월 30일 새로 열어요")).toBe("11월 30일 오픈");
    expect(nounForm("포장하면 2,000원 할인해 드려요")).toBe("포장하면 2,000원 할인");
    expect(nounForm("첫 방문 20% 할인합니다")).toBe("첫 방문 20% 할인");
    expect(nounForm("1인 9,000원이에요")).toBe("1인 9,000원");
    expect(nounForm("오늘까지예요!")).toBe("오늘까지");
    expect(nounForm("음료 한 잔 드려요")).toBe("음료 한 잔 증정");
    expect(nounForm("월요일은 쉬어요")).toBe("월요일은 휴무");
    expect(nounForm("포장 돼요")).toBe("포장 가능");
    expect(nounForm("주차 공간 있어요")).toBe("주차 공간 있음");
    expect(nounForm("지금 예약하세요")).toBe("지금 예약");
  });

  it("이미 이름꼴이거나 모르는 끝맺음은 그대로", () => {
    for (const t of ["신메뉴 쯔유 오뎅탕", "2,000원", "겨울 한정 굴국밥", "예약 필요", "필라테스 요가", "12월 5일 오픈", "매장에서 만나 보세요"]) expect(nounForm(t)).toBe(t);
  });
});
