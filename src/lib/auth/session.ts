import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/firebase/admin";
import { getUser } from "@/lib/db/users";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "./constants";

/**
 * 로그인 세션 (서버 전용).
 *
 * 흐름
 * 1. 브라우저가 Firebase Auth 로 로그인 → ID 토큰을 받는다.
 * 2. POST /api/auth/session 으로 ID 토큰을 보낸다.
 * 3. 서버가 createSessionFromIdToken() 으로 세션 쿠키를 만들어 httpOnly 쿠키(__session)로 내려준다.
 * 4. 그 뒤 모든 서버 화면·API 는 getSessionUser() 로 쿠키를 확인한다.
 */

/** ID 토큰을 확인하고 세션 쿠키 값을 만든다. */
export async function createSessionFromIdToken(
  idToken: string,
): Promise<{ sessionCookie: string; uid: string; email: string | null }> {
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
  const sessionCookie = await auth.createSessionCookie(idToken, { expiresIn: SESSION_MAX_AGE_SECONDS * 1000 });
  return { sessionCookie, uid: decoded.uid, email: decoded.email ?? null };
}

/** 세션 쿠키 설정값. 자바스크립트에서 읽을 수 없는(httpOnly) 쿠키다. */
export function sessionCookieOptions(maxAge: number = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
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
    // true = 로그아웃·계정 정지로 취소된 세션도 걸러 낸다.
    const decoded = await auth.verifySessionCookie(sessionCookie, true);
    return await getUser(decoded.uid);
  } catch {
    return null;
  }
});
