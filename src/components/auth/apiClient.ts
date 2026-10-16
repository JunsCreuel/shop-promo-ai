/**
 * 로그인·계정 화면이 서버 API 를 부를 때 쓰는 도우미 (브라우저 전용).
 * 실패하면 서버가 준 한국어 문장(message)을 돌려준다.
 */
export interface ApiCallResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  message: string;
}

const FALLBACK_MESSAGE = "잠시 후 다시 시도해 주세요.";

export async function callAuthApi<T = Record<string, unknown>>(
  url: string,
  method: "POST" | "DELETE",
  body?: unknown,
): Promise<ApiCallResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
    return {
      ok: res.ok,
      status: res.status,
      data: json,
      message: json?.message ?? (res.ok ? "" : FALLBACK_MESSAGE),
    };
  } catch {
    return { ok: false, status: 0, data: null, message: "인터넷 연결을 확인해 주세요." };
  }
}
