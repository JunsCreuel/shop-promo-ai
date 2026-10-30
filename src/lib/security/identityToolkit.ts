import "server-only";
import { auth } from "@/lib/firebase/admin";
import { getAppUrl } from "@/lib/env";

/**
 * Firebase Authentication REST API 를 서버에서 부르는 도우미.
 *
 * Admin SDK 에는 "비밀번호가 맞는지 확인"과 "메일 보내기"가 없어서 REST API 를 쓴다.
 * - 에뮬레이터: FIREBASE_AUTH_EMULATOR_HOST 로 보낸다.
 * - 배포: identitytoolkit.googleapis.com. API 키는 브라우저용 공개 키(NEXT_PUBLIC_FIREBASE_API_KEY)와 같다.
 *
 * 보안: 비밀번호·토큰은 로그에 남기지 않는다. 실패하면 Firebase 의 오류 코드(예: INVALID_PASSWORD)만 남긴다.
 */

function baseUrl(): string {
  const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (emulator) return `http://${emulator}/identitytoolkit.googleapis.com/v1`;
  return "https://identitytoolkit.googleapis.com/v1";
}

function apiKey(): string {
  return process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "";
}

interface ToolkitError {
  error?: { message?: string };
}

async function call<T>(endpoint: string, body: Record<string, unknown>): Promise<{ ok: true; data: T } | { ok: false; code: string }> {
  try {
    const res = await fetch(`${baseUrl()}/${endpoint}?key=${encodeURIComponent(apiKey())}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // API 키에 "HTTP 리퍼러 제한"을 걸어 둔 경우를 위해 우리 주소를 알려 준다
        Referer: `${getAppUrl()}/`,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as T & ToolkitError;
    if (!res.ok) {
      const code = (json.error?.message ?? `HTTP_${res.status}`).split(" ")[0];
      return { ok: false, code };
    }
    return { ok: true, data: json };
  } catch {
    return { ok: false, code: "NETWORK_ERROR" };
  }
}

/**
 * 이메일·비밀번호가 맞는지 확인하고, 맞으면 방금 로그인한 ID 토큰을 돌려준다 (틀리면 null).
 * 비밀번호 바꾸기·계정 삭제 전 "다시 확인"과, 가입 직후 세션 만들기에 쓴다.
 */
export async function verifyPassword(email: string, password: string): Promise<{ idToken: string; uid: string } | null> {
  const result = await call<{ idToken: string; localId: string }>("accounts:signInWithPassword", {
    email,
    password,
    returnSecureToken: true,
  });
  if (!result.ok) return null;
  return { idToken: result.data.idToken, uid: result.data.localId };
}

/** 이 계정의 ID 토큰을 서버에서 만든다 (인증 메일 보내기용). */
async function idTokenForUid(uid: string): Promise<string | null> {
  try {
    const customToken = await auth.createCustomToken(uid);
    const result = await call<{ idToken: string }>("accounts:signInWithCustomToken", {
      token: customToken,
      returnSecureToken: true,
    });
    return result.ok ? result.data.idToken : null;
  } catch {
    return null;
  }
}

/** 인증 메일 보내기. idToken 이 있으면 그것으로, 없으면 uid 로 만들어서. 성공하면 true. */
export async function sendVerificationEmail(input: { idToken?: string; uid: string }): Promise<boolean> {
  const idToken = input.idToken ?? (await idTokenForUid(input.uid));
  if (!idToken) return false;
  const result = await call("accounts:sendOobCode", {
    requestType: "VERIFY_EMAIL",
    idToken,
    continueUrl: `${getAppUrl()}/dashboard`,
  });
  if (!result.ok) console.warn("[auth] 인증 메일 보내기 실패", result.code);
  return result.ok;
}

/**
 * 비밀번호 재설정 메일 보내기.
 * 가입하지 않은 주소여도 호출한 쪽에는 같은 결과를 보여 준다 (가입 여부를 알려 주지 않기 위해).
 */
export async function sendPasswordResetEmail(email: string): Promise<void> {
  const result = await call("accounts:sendOobCode", {
    requestType: "PASSWORD_RESET",
    email,
    continueUrl: `${getAppUrl()}/login`,
  });
  if (!result.ok && result.code !== "EMAIL_NOT_FOUND") console.warn("[auth] 재설정 메일 보내기 실패", result.code);
}

/**
 * 서버가 만든 커스텀 토큰으로 로그인해 ID 토큰을 받는다 (시험용 로그인 전용, lib/auth/smokeLogin.ts).
 * 실패하면 Firebase 오류 코드.
 */
export async function signInWithCustomToken(token: string): Promise<{ ok: true; idToken: string } | { ok: false; code: string }> {
  const r = await call<{ idToken: string }>("accounts:signInWithCustomToken", { token, returnSecureToken: true });
  return r.ok ? { ok: true, idToken: r.data.idToken } : { ok: false, code: r.code };
}

/** 이메일·비밀번호로 로그인해 ID 토큰을 받는다 (실패하면 Firebase 오류 코드, 시험용 로그인 전용) */
export async function signInWithPasswordCode(email: string, password: string): Promise<{ ok: true; idToken: string } | { ok: false; code: string }> {
  const r = await call<{ idToken: string }>("accounts:signInWithPassword", { email, password, returnSecureToken: true });
  return r.ok ? { ok: true, idToken: r.data.idToken } : { ok: false, code: r.code };
}
