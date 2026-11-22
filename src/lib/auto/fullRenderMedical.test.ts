import { describe, expect, it } from "vitest";
import { MED_NO_PEOPLE, isMedicalIndustry } from "./fullRender";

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
