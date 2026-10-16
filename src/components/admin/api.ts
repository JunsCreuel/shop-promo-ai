/**
 * 매니저 화면(클라이언트)에서 서버 API 를 부르는 도우미.
 * - JSON 본문이면 Content-Type 을 붙인다 (빼면 415 — CSRF 방지 규칙)
 * - 응답이 { ok: false, message } 면 그 문장을, 연결이 안 되면 기본 문장을 돌려준다.
 * 비밀번호·토큰 같은 값은 여기서 다루지 않는다 (로그인 쿠키는 브라우저가 알아서 붙임).
 */

export type ApiCallResult<T> = ({ ok: true } & T) | { ok: false; status: number; message: string; code?: string };

const NETWORK_MESSAGE = "연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요.";

export async function callApi<T extends object = object>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<ApiCallResult<T>> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 0, message: NETWORK_MESSAGE };
  }
  const json = (await res.json().catch(() => null)) as (Record<string, unknown> & { ok?: boolean }) | null;
  if (res.ok && json?.ok) return json as { ok: true } & T;
  return {
    ok: false,
    status: res.status,
    message: typeof json?.message === "string" ? json.message : NETWORK_MESSAGE,
    code: typeof json?.code === "string" ? json.code : typeof json?.reason === "string" ? json.reason : undefined,
  };
}

/** 매니저 API 주소 */
export const adminPaths = {
  memo: (shopId: string) => `/api/admin/shops/${encodeURIComponent(shopId)}/memo`,
  visits: (shopId: string) => `/api/admin/shops/${encodeURIComponent(shopId)}/visits`,
  visit: (shopId: string, visitId: string) =>
    `/api/admin/shops/${encodeURIComponent(shopId)}/visits/${encodeURIComponent(visitId)}`,
  monthly: (shopId: string, yearMonth: string) =>
    `/api/admin/shops/${encodeURIComponent(shopId)}/monthly/${encodeURIComponent(yearMonth)}`,
  monthlyPlan: (shopId: string, yearMonth: string) => `${adminPaths.monthly(shopId, yearMonth)}/plan`,
  monthlyReport: (shopId: string, yearMonth: string) => `${adminPaths.monthly(shopId, yearMonth)}/report`,
  /** 모듈 F 가 만드는 수동 활성화 API */
  manualActivate: "/api/billing/manual-activate",
  /** 모듈 A 의 AI API */
  aiMonthlyPlan: "/api/ai/monthly-plan",
  aiMonthlyReport: "/api/ai/monthly-report",
} as const;
