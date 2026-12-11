import { safeNextPath } from "@/lib/auth/roles";

/**
 * 로그인 화면에서 쓰는 도우미 (브라우저 전용).
 * Firebase Auth 로 받은 ID 토큰을 서버로 보내 세션 쿠키를 만든다.
 */
export interface SessionResponse {
  ok: boolean;
  /** 로그인 뒤 갈 곳 */
  redirectTo?: string;
  message?: string;
  /** 실패 이유 (consent_required: 처음 가입이라 약관 동의가 필요) */
  code?: string;
}

export async function startServerSession(
  idToken: string,
  /** remember = "로그인 상태 유지"를 고름 (P-011, 14일). 없으면 브라우저를 닫으면 로그아웃 */
  options: {
    profile?: { name: string; phone: string };
    next?: string | null;
    consents?: { terms: boolean; privacy: boolean; marketing: boolean };
    remember?: boolean;
  } = {},
): Promise<SessionResponse> {
  const res = await fetch("/api/auth/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      idToken,
      profile: options.profile,
      next: options.next ?? undefined,
      consents: options.consents,
      ...(options.remember ? { remember: true } : {}),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as SessionResponse;
  if (!res.ok)
    return {
      ok: false,
      code: data.code,
      message: data.message ?? "로그인하지 못했어요. 다시 시도해 주세요.",
    };
  // 서버가 이미 검사했지만, 이동하기 직전에 한 번 더 우리 사이트 안의 경로인지 확인한다.
  return { ok: true, redirectTo: safeNextPath(data.redirectTo) ?? "/create" };
}
