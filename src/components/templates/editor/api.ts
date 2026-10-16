/**
 * 편집 화면(클라이언트)에서 우리 API 를 부르는 도우미.
 * - 언제나 Content-Type: application/json 을 붙인다 (빼면 415 — CSRF 막기, src/lib/http.ts readJson)
 * - 일반 API 실패 { ok:false, code, message } 와 AI API 실패 { ok:false, reason, message } 를 같은 모양으로 돌려준다.
 */

export type ApiCall<T> =
  | { ok: true; status: number; body: T }
  | {
      ok: false;
      status: number;
      /** 원장님께 그대로 보여 줄 문장 */
      message: string;
      /** code(일반 API) 또는 reason(AI API) */
      code: string;
      body: Record<string, unknown> | null;
    };

const NETWORK_MESSAGE = "인터넷 연결을 확인한 뒤 다시 시도해 주세요.";

async function call<T>(url: string, init: RequestInit): Promise<ApiCall<T>> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store" });
  } catch {
    return { ok: false, status: 0, message: NETWORK_MESSAGE, code: "network", body: null };
  }
  let body: Record<string, unknown> | null = null;
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }
  if (res.ok && body && body.ok === true) return { ok: true, status: res.status, body: body as T };
  const message = typeof body?.message === "string" && body.message ? body.message : "잠시 후 다시 시도해 주세요.";
  const code = typeof body?.code === "string" ? body.code : typeof body?.reason === "string" ? body.reason : "error";
  return { ok: false, status: res.status, message, code, body };
}

export function postJson<T>(url: string, payload: unknown): Promise<ApiCall<T>> {
  return call<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function getJson<T>(url: string): Promise<ApiCall<T>> {
  return call<T>(url, { method: "GET" });
}
