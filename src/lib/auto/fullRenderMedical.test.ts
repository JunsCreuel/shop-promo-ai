import { describe, expect, it } from "vitest";
import { STRIKE_RULE, isMedicalIndustry } from "./fullRender";
import { MED_NO_PEOPLE, medObject } from "./medicalDesign";

// 2026-11-22 사용자 결정 11 ① 의료 업종에서 AI 로 만든 인물·진료실 사진 막기
describe("의료 업종 인물·진료실 막기", () => {
  it("분석이 정한 영어 업종 이름으로 의료 업종을 알아본다", () => {
    for (const i of ["internal medicine clinic", "dental clinic", "korean medicine clinic", "pharmacy", "피부과 의원"]) expect(isMedicalIndustry(i), i).toBe(true);
    for (const i of ["skincare and head spa", "skin care clinic", "aesthetic clinic", "hair salon", "korean restaurant", "cafe"]) expect(isMedicalIndustry(i), i).toBe(false);
  });
  it("사람·진료실을 그리지 말라는 줄이 있다", () => {
    expect(MED_NO_PEOPLE).toMatch(/never draw people/);
    expect(MED_NO_PEOPLE).toMatch(/clinic interiors/);
  });
});

// 2026-12-04 대표 "너무 단순한 피피티같은 느낌" → 사물 사진이 주인공
describe("병원 포스터의 주인공 사물", () => {
  it("안내 내용 → 계절(휴진) → 진료 과목 순서로 고른다", () => {
    expect(medObject("주차 안내 12월 해온솔 정형외과", "clinic-parking")).toContain("toy car");
    expect(medObject("12월 휴진 안내 새온결 치과", "clinic-holiday")).toContain("pine branch");
    expect(medObject("겨울 진료 시간 새온결 치과", "clinic-hours")).toContain("toothbrush");
    expect(medObject("11월 진료 시간 윤슬담 내과", "clinic-hours")).toContain("maple");
  });
});

// 2026-11-22 한식 예시 그림: 정가가 "~~13,000원~~" 물결표 글자로 그려짐
describe("정가 줄", () => {
  it("실제 선으로 긋고 물결표 글자는 쓰지 말라는 줄이 있다", () => {
    expect(STRIKE_RULE).toMatch(/real thin line/);
    expect(STRIKE_RULE).toMatch(/never write tilde/);
  });
});
