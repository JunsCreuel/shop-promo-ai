import { describe, expect, it } from "vitest";
import { REMEMBER_MAX_AGE_SECONDS, SESSION_MAX_AGE_SECONDS } from "./constants";
import { sessionCookieSettings, sessionExpiresInMs } from "./sessionCookie";

/**
 * P-011 로그인 상태 유지 (2026-11-25 대표 승인, CLAUDE.md 운영): 손님이 로그인할 때 고르면 최대 14일 유지, 안 고르면 지금처럼 브라우저를 닫으면 로그아웃.
 * 보안 속성(httpOnly · secure · sameSite)은 그대로.
 */
describe("세션 쿠키 설정", () => {
  it("고르지 않으면 지금처럼: 기간 없는 브라우저 세션 쿠키, 서버 세션 5일", () => {
    const o = sessionCookieSettings(false, true);
    expect(o).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    expect("maxAge" in o).toBe(false);
    expect(sessionExpiresInMs(false)).toBe(SESSION_MAX_AGE_SECONDS * 1000);
  });

  it("고르면 14일 (Firebase 세션 쿠키 최대), 쿠키도 14일", () => {
    expect(REMEMBER_MAX_AGE_SECONDS).toBe(14 * 24 * 60 * 60);
    expect(sessionCookieSettings(true, true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: REMEMBER_MAX_AGE_SECONDS,
    });
    expect(sessionExpiresInMs(true)).toBe(REMEMBER_MAX_AGE_SECONDS * 1000);
  });

  it("개발(에뮬레이터)에서는 secure 를 끈다 — 예전과 같음", () => {
    expect(sessionCookieSettings(false, false).secure).toBe(false);
    expect(sessionCookieSettings(true, false)).toMatchObject({
      httpOnly: true,
      secure: false,
      maxAge: REMEMBER_MAX_AGE_SECONDS,
    });
  });
});
