import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/firebase/admin";
import { getUser } from "@/lib/db/users";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";
import { SESSION_COOKIE_NAME } from "./constants";
import { sessionCookieSettings, sessionExpiresInMs } from "./sessionCookie";

/**
 * 로그인 세션 (서버 전용).
 *
 * 흐름
 * 1. 브라우저가 Firebase Auth 로 로그인 → ID 토큰을 받는다.
 * 2. POST /api/auth/session 으로 ID 토큰을 보낸다.
 * 3. 서버가 createSessionFromIdToken() 으로 세션 쿠키를 만들어 httpOnly 쿠키(__session)로 내려준다.
 * 4. 그 뒤 모든 서버 화면·API 는 getSessionUser() 로 쿠키를 확인한다.
 */

export interface CreatedSession {
  sessionCookie: string;
  uid: string;
  email: string | null;
  /** Firebase 가 이메일 주인임을 확인했는지 (이메일·비밀번호 가입 직후에는 false) */
  emailVerified: boolean;
  /** 로그인 방법 (예: "google.com", "password") */
  provider: string;
}

/** ID 토큰을 확인하고 세션 쿠키 값을 만든다. remember = 손님이 "로그인 상태 유지"를 고름 (P-011, 14일) */
export async function createSessionFromIdToken(idToken: string, remember = false): Promise<CreatedSession> {
  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken);
  } catch {
    throw new HttpError(401, "unauthorized", "로그인 정보를 확인하지 못했어요. 다시 로그인해 주세요.");
  }
  // 방금(5분 안) 로그인한 토큰만 받는다. (Firebase 권장: 훔친 오래된 토큰으로 세션을 만들지 못하게)
  const secondsSinceLogin = Date.now() / 1000 - decoded.auth_time;
  if (secondsSinceLogin > 5 * 60) {
    throw new HttpError(401, "unauthorized", "다시 로그인해 주세요.");
  }
  const sessionCookie = await auth.createSessionCookie(idToken, { expiresIn: sessionExpiresInMs(remember) });
  return {
    sessionCookie,
    uid: decoded.uid,
    email: decoded.email ?? null,
    emailVerified: decoded.email_verified === true,
    provider: decoded.firebase?.sign_in_provider ?? "",
  };
}

/** 되돌릴 수 없는 일(회원 탈퇴)은 방금 로그인한 사람만: 이 시간(초)이 지났으면 다시 로그인 */
const RECENT_LOGIN_SECONDS = 10 * 60;

/** 이 세션이 방금(10분 안) 로그인한 것인지. 구글 로그인은 비밀번호로 다시 확인할 수 없어서 로그인한 때를 본다 */
export async function isRecentLogin(sessionCookie: string | undefined): Promise<boolean> {
  if (!sessionCookie) return false;
  const decoded = await auth.verifySessionCookie(sessionCookie);
  return Date.now() / 1000 - decoded.auth_time <= RECENT_LOGIN_SECONDS;
}

/**
 * 로그아웃: 이 세션 쿠키의 주인의 모든 세션을 취소한다.
 * 쿠키만 지우면, 복사해 둔 쿠키가 만료(5일)까지 계속 쓰일 수 있어서 서버에서도 끊는다.
 * (Firebase 는 세션 하나만 끊을 수 없어서, 그 계정의 다른 기기 로그인도 같이 끝난다.)
 * 쿠키가 이미 만료됐거나 틀렸으면 할 일이 없으므로 조용히 넘어간다.
 */
export async function revokeSession(sessionCookie: string | undefined): Promise<void> {
  if (!sessionCookie) return;
  try {
    const decoded = await auth.verifySessionCookie(sessionCookie);
    await auth.revokeRefreshTokens(decoded.sub);
  } catch {
    // 이미 쓸 수 없는 쿠키 → 쿠키만 지우면 된다.
  }
}

/**
 * 모든 기기에서 로그아웃: 이 계정의 모든 세션·새로 고침 토큰을 취소한다.
 * (비밀번호를 바꿨거나, 기기를 잃어버렸을 때)
 */
export async function revokeAllSessions(uid: string): Promise<void> {
  await auth.revokeRefreshTokens(uid);
}

/**
 * 세션 쿠키 설정값. 자바스크립트에서 읽을 수 없는(httpOnly) 쿠키다.
 * 기본은 기간(maxAge)을 주지 않는 "브라우저 세션 쿠키"라 브라우저를 닫으면 사라진다
 * (2026-10-24 사용자 지시: 나갔다 들어오면 다시 로그인). 서버 쪽 세션도 최대 SESSION_MAX_AGE_SECONDS 뒤에 끝난다.
 * remember = 손님이 "로그인 상태 유지"를 고름 → 쿠키·서버 세션 14일 (P-011 2026-11-25 대표 승인, sessionCookie.ts).
 */
export function sessionCookieOptions(remember = false) {
  return sessionCookieSettings(remember, process.env.NODE_ENV === "production");
}

/**
 * 지금 로그인한 사람 (없으면 null).
 * 한 번의 요청 안에서는 여러 번 불러도 한 번만 확인한다 (React cache).
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) return null;
  try {
    // 서명·만료는 서버 안에서 바로 확인한다 (구글 공개 키는 캐시됨, 네트워크 없음).
    const decoded = await auth.verifySessionCookie(sessionCookie);
    // 취소된 세션·정지된 계정 확인(구글에 물어봄)과 회원 문서 읽기를 동시에 한다 (2026-11-10 속도: 차례로 하던 것을 한 번에).
    // 확인 내용은 verifySessionCookie(cookie, true) 가 안에서 하는 것과 같다: 정지된 계정이 아니고, 로그아웃(토큰 취소) 뒤에도 살아 있는 옛 세션이 아닐 것.
    const [record, user] = await Promise.all([auth.getUser(decoded.uid), getUser(decoded.uid)]);
    if (record.disabled) return null;
    if (record.tokensValidAfterTime && decoded.auth_time * 1000 < new Date(record.tokensValidAfterTime).getTime()) return null;
    return user;
  } catch {
    return null;
  }
});
