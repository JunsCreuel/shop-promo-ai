/**
 * 인쇄용 고화질 횟수 (2026-11-25 대표 승인 c3be324, 요금제팀 P-003 P2): 디자인 하나에 처음 받기(1번 사용) 뒤로 무료 다시 받기 2번 = 처음 포함 3번,
 * 그 뒤는 다시 "1번 사용" (그 1번으로 또 3번). 인쇄용 12,900원이 3번이면 마진 65.2% (하한 65%). 같은 그림 저장본은 세지 않는다(라우트).
 */
export const HQ_PER_CHARGE = 3;

/** 지금까지 받은 횟수(prev) → 이번에 뺄지, 받은 뒤 횟수, 받은 뒤 남은 무료 횟수 */
export function hqUseStep(prev: number): { charge: boolean; uses: number; freeLeft: number } {
  const p = Math.max(0, Math.floor(prev));
  const uses = p + 1;
  return { charge: p % HQ_PER_CHARGE === 0, uses, freeLeft: hqFreeLeft(uses) };
}

/** 버튼용: 다음 받기가 무료인 횟수 (0 이면 다음은 "1번 사용") */
export function hqFreeLeft(uses: number): number {
  const r = Math.max(0, Math.floor(uses)) % HQ_PER_CHARGE;
  return r === 0 ? 0 : HQ_PER_CHARGE - r;
}
