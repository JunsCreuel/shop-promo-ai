import type { ShopEditorData } from "@/lib/shop/editorData";
import type { ShopSection } from "@/lib/shop/schemas";

/**
 * 가게 정보 화면 → /api/shop/* 부르기 (브라우저에서 씀).
 * 결과는 언제나 { ok: true, ... } 또는 { ok: false, code, message, fieldErrors? } 모양이다.
 * (네트워크가 끊겨도 throw 하지 않고 ok:false 로 돌려준다)
 */

export interface ApiFailure {
  ok: false;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
}
export type ApiResult<T> = ({ ok: true } & T) | ApiFailure;

const NETWORK_FAILURE: ApiFailure = { ok: false, code: "network", message: "인터넷 연결을 확인하고 다시 시도해 주세요." };

async function call<T>(url: string, init: RequestInit): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store" });
  } catch {
    return NETWORK_FAILURE;
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // JSON 이 아닌 응답 (서버 오류 페이지 등)
  }
  if (body && typeof body === "object" && "ok" in body) {
    return body as ApiResult<T>;
  }
  return { ok: false, code: "internal_error", message: res.status === 413 ? "파일이 너무 커요." : "잠시 후 다시 시도해 주세요." };
}

function jsonInit(method: string, payload: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) };
}

export function saveSection(shopId: string, section: ShopSection, data: unknown) {
  return call<{ shop: ShopEditorData }>("/api/shop/section", jsonInit("PATCH", { shopId, section, data }));
}

export function createShopRequest(input: unknown) {
  return call<{ shopId: string; slug: string | null; slugSaved: boolean }>("/api/shop", jsonInit("POST", input));
}

export interface SlugCheckResponse {
  check: { slug: string; available: boolean; message: string } | null;
  suggestions: string[];
}

export function checkSlugRequest(params: { slug?: string; name?: string; neighborhood?: string; shopId?: string }) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  return call<SlugCheckResponse>(`/api/shop/slug?${query.toString()}`, { method: "GET" });
}

export function setSlugRequest(shopId: string, slug: string) {
  return call<{ slug: string }>("/api/shop/slug", jsonInit("PUT", { shopId, slug }));
}

export function uploadPhotoRequest(shopId: string, file: Blob, fileName: string, meta: { kind: string; role: string; note: string }) {
  const form = new FormData();
  form.set("file", file, fileName);
  form.set("kind", meta.kind);
  form.set("role", meta.role);
  form.set("note", meta.note);
  return call<{ photoId: string; shop: ShopEditorData }>(`/api/shop/photos?shopId=${encodeURIComponent(shopId)}`, {
    method: "POST",
    body: form,
  });
}

export function deletePhotoRequest(shopId: string, photoId: string) {
  return call<{ shop: ShopEditorData }>("/api/shop/photos", jsonInit("DELETE", { shopId, photoId }));
}
