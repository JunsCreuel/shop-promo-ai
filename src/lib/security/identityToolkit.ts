import "server-only";
import { getAppUrl } from "@/lib/env";

/**
 * Firebase Authentication REST API 를 서버에서 부르는 도우미.
 *
 * Admin SDK 에는 "토큰으로 로그인해 ID 토큰 받기"가 없어서 REST API 를 쓴다.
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
