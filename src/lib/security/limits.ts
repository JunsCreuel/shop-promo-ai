/**
 * 속도 제한 값 (한 열쇠당 windowSec 초 동안 limit 번).
 * 몰아치기 · AI 남용을 막는다. 값은 운영하면서 조정한다.
 */
export const RATE_LIMITS = {
  /** 세션 만들기(로그인 마무리): IP 당 10분 30번 */
  sessionPerIp: { limit: 30, windowSec: 10 * 60 },
  /** 내 데이터 내려받기: 사람당 1시간 10번 */
  exportPerUser: { limit: 10, windowSec: 60 * 60 },
  /** AI 생성 API: 사람당 10분 30번 (월 횟수와 별개로, 짧은 시간의 몰아치기 방지) — 모듈 A 가 쓴다 */
  aiPerUser: { limit: 30, windowSec: 10 * 60 },
  /** 사진 올리기: 사람당 10분 40번 — 모듈 B 가 쓴다 */
  uploadPerUser: { limit: 40, windowSec: 10 * 60 },
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;
