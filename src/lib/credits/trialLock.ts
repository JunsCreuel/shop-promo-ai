import type { CreditStatus } from "./plans";

/**
 * P-008 R1 무료 체험 잠금 (2026-11-25 팀장 결정, 요금제팀 P-003 발견): 무료 체험은 "홍보물 하나"(약관 제5조 "무료 체험을 한 번", FAQ "홍보물 하나")인데
 * 사진 편집(배경 지우기 50 · 선명하게 50 · 스튜디오 사진 200)과 쿠폰 다운로드(100)가 체험 몫 300 을 먹어, 먼저 누르면 체험 포스터를 못 만들었다.
 * → 체험 계정은 이 기능들을 "유료 전용"으로 잠근다 (서버가 막고, 화면은 같은 말로 잠금 표시). 관리자(무제한)는 열림.
 */
// 결제를 열 때까지 "유료 전용"으로 통일 (팀장 결정 12-5, 요금제팀 P-003 13-2 P1 — 결과 화면·메뉴판과 같은 말)
export const TRIAL_LOCK_LABEL = "유료 전용";

export function trialLocked(status: Pick<CreditStatus, "plan" | "unlimited">): boolean {
  return !status.unlimited && status.plan === "free";
}

/** "사진 편집은 유료 전용이에요." (받침에 따라 은/는) */
export function trialLockedMessage(what: string): string {
  const last = what.charCodeAt(what.length - 1);
  const batchim = last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 !== 0;
  return `${what}${batchim ? "은" : "는"} ${TRIAL_LOCK_LABEL}이에요.`;
}
