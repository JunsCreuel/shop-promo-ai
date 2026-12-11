import { REMEMBER_MAX_AGE_SECONDS, SESSION_MAX_AGE_SECONDS } from "./constants";

/**
 * 세션 쿠키 설정 (순수 함수, P-011 2026-11-25 대표 승인 "로그인 상태 유지"):
 * - remember = false (기본, 예전 그대로): 기간(maxAge) 없는 브라우저 세션 쿠키라 브라우저를 닫으면 사라진다 (2026-10-24 사용자 지시), 서버 세션 5일.
 * - remember = true (손님이 로그인할 때 고름): 쿠키·서버 세션 모두 14일 (Firebase 세션 쿠키 최대).
 * 자바스크립트에서 읽을 수 없는(httpOnly) 쿠키, sameSite lax, 운영에서는 secure — 고르든 안 고르든 같다. 로그아웃은 서버에서 세션을 끊고 쿠키를 지운다.
 */
export type SessionCookieSettings = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge?: number;
};

export function sessionCookieSettings(
  remember: boolean,
  isProduction: boolean,
): SessionCookieSettings {
  const base: SessionCookieSettings = {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  };
  return remember ? { ...base, maxAge: REMEMBER_MAX_AGE_SECONDS } : base;
}

/** 서버 세션(Firebase 세션 쿠키) 유지 시간 (밀리초) */
export function sessionExpiresInMs(remember: boolean): number {
  return (remember ? REMEMBER_MAX_AGE_SECONDS : SESSION_MAX_AGE_SECONDS) * 1000;
}
