/**
 * 속도 제한 값 (한 열쇠당 windowSec 초 동안 limit 번).
 * 무차별 대입(비밀번호 맞히기)·자동 가입·AI 남용을 막는다. 값은 운영하면서 조정한다.
 */
export const RATE_LIMITS = {
  /** 회원가입: IP 당 1시간 5번 */
  signupPerIp: { limit: 5, windowSec: 60 * 60 },
  /** 세션 만들기(로그인 마무리): IP 당 10분 30번 */
  sessionPerIp: { limit: 30, windowSec: 10 * 60 },
  /** 비밀번호 재설정 메일: IP 당 1시간 10번, 이메일당 1시간 3번 */
  passwordResetPerIp: { limit: 10, windowSec: 60 * 60 },
  passwordResetPerEmail: { limit: 3, windowSec: 60 * 60 },
  /** 인증 메일 다시 보내기: 사람당 1시간 3번 */
  verifyEmailPerUser: { limit: 3, windowSec: 60 * 60 },
  /** 비밀번호 바꾸기·계정 삭제 (현재 비밀번호 확인): 사람당 1시간 5번 */
  reauthPerUser: { limit: 5, windowSec: 60 * 60 },
  /** 내 데이터 내려받기: 사람당 1시간 10번 */
  exportPerUser: { limit: 10, windowSec: 60 * 60 },
  /** AI 생성 API: 사람당 10분 30번 (월 횟수와 별개로, 짧은 시간의 몰아치기 방지) — 모듈 A 가 쓴다 */
  aiPerUser: { limit: 30, windowSec: 10 * 60 },
  /** 사진 올리기: 사람당 10분 40번 — 모듈 B 가 쓴다 */
  uploadPerUser: { limit: 40, windowSec: 10 * 60 },
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;
