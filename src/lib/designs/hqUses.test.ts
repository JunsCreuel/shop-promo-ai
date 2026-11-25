import { describe, expect, it } from "vitest";
import { HQ_PER_CHARGE, hqFreeLeft, hqUseStep } from "./hqUses";

/**
 * 인쇄용 고화질 횟수 (2026-11-25 대표 승인 c3be324, 요금제팀 P-003 P2): 디자인 하나에 처음 받기(1번 사용) 뒤로 무료 다시 받기 2번 = 처음 포함 3번,
 * 그 뒤는 다시 "1번 사용" (그 1번으로 또 3번). 같은 그림을 저장본으로 돌려주는 것은 세지 않는다(라우트).
 */
describe("인쇄용 고화질 몇 번째인지", () => {
  it("한 번 쓰면 3번까지", () => {
    expect(HQ_PER_CHARGE).toBe(3);
  });
  it.each([
    [0, true, 2],
    [1, false, 1],
    [2, false, 0],
    [3, true, 2],
    [4, false, 1],
  ])("지금까지 %i번 받았으면 이번은 빼기=%s, 받은 뒤 무료 %i번 남음", (prev, charge, left) => {
    expect(hqUseStep(prev)).toEqual({ charge, uses: prev + 1, freeLeft: left });
  });
  it("버튼용 남은 무료 횟수 (처음은 0 → '1번 사용')", () => {
    expect([0, 1, 2, 3, 4].map(hqFreeLeft)).toEqual([0, 2, 1, 0, 2]);
  });
});
