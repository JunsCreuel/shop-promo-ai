/**
 * SNS·플레이스 글 화면에서 서버 API 를 부르는 도우미 (브라우저에서 씀).
 * - JSON 요청에는 꼭 Content-Type: application/json 을 붙인다 (없으면 서버가 415 — CSRF 방지).
 * - 인터넷이 끊기거나 응답이 깨져도 화면이 멈추지 않게 실패 모양으로 바꿔 돌려준다.
 * - 요청·응답 본문을 console 에 찍지 않는다 (리뷰 원문·가게 정보가 들어 있음).
 */

import type { AiResult } from "@/lib/ai/types";
import type { PostKind } from "@/lib/types";
import type { QuotaResponse, QuotaSummary } from "@/lib/types/api";
import type { CreatePostRequest, UpdatePostRequest } from "./lib/postSchemas";
import type { ClientPost } from "./lib/types";

export const NETWORK_MESSAGE = "연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요.";

async function send(url: string, init: RequestInit): Promise<{ status: number; json: unknown }> {
  try {
    const res = await fetch(url, { ...init, cache: "no-store" });
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
  } catch {
    return { status: 0, json: null };
  }
}

function jsonInit(method: string, body: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function hasOk(value: unknown): value is { ok: boolean } {
  return typeof value === "object" && value !== null && "ok" in value && typeof (value as { ok: unknown }).ok === "boolean";
}

/** AI 응답이 아닌 것(연결 끊김·서버 오류 화면 등)을 AiResult 실패 모양으로 */
function aiFallback(status: number): Extract<AiResult<never>, { ok: false }> {
  if (status === 401) return { ok: false, reason: "unauthorized", message: "다시 로그인해 주세요.", remaining: null };
  return { ok: false, reason: "internal_error", message: NETWORK_MESSAGE, remaining: null };
}

export type AiPath =
  | "/api/ai/instagram"
  | "/api/ai/place"
  | "/api/ai/events"
  | "/api/ai/review-reply"
  | "/api/ai/monthly-plan"
  | "/api/ai/check";

/** AI API 부르기 (응답은 언제나 AiResult 모양) */
export async function callAi<T>(path: AiPath, body: unknown): Promise<AiResult<T>> {
  const { status, json } = await send(path, jsonInit("POST", body));
  if (hasOk(json) && (json.ok || "reason" in json)) return json as AiResult<T>;
  return aiFallback(status);
}

/** 이번 달 남은 횟수 (준비 중·실패면 null) */
export async function fetchQuota(shopId: string): Promise<QuotaSummary | null> {
  const { json } = await send(`/api/ai/quota?shopId=${encodeURIComponent(shopId)}`, { method: "GET" });
  if (hasOk(json) && json.ok) return (json as Extract<QuotaResponse, { ok: true }>).data;
  return null;
}

export type SaveResult<T> = ({ ok: true } & T) | { ok: false; message: string; code?: string };

function failure(json: unknown): { ok: false; message: string; code?: string } {
  const body = (typeof json === "object" && json !== null ? json : {}) as { message?: unknown; code?: unknown };
  return {
    ok: false,
    message: typeof body.message === "string" ? body.message : NETWORK_MESSAGE,
    code: typeof body.code === "string" ? body.code : undefined,
  };
}

/** 새 초안 저장 — POST /api/posts */
export async function createPostRequest(body: CreatePostRequest): Promise<SaveResult<{ post: ClientPost }>> {
  const { json } = await send("/api/posts", jsonInit("POST", body));
  if (hasOk(json) && json.ok) return json as { ok: true; post: ClientPost };
  return failure(json);
}

/** 초안 고치기·상태 바꾸기 — PATCH /api/posts/[postId] */
export async function updatePostRequest(postId: string, body: UpdatePostRequest): Promise<SaveResult<{ post: ClientPost }>> {
  const { json } = await send(`/api/posts/${encodeURIComponent(postId)}`, jsonInit("PATCH", body));
  if (hasOk(json) && json.ok) return json as { ok: true; post: ClientPost };
  return failure(json);
}

/** 초안 지우기 — DELETE /api/posts/[postId]?shopId= */
export async function deletePostRequest(postId: string, shopId: string): Promise<SaveResult<object>> {
  const { json } = await send(`/api/posts/${encodeURIComponent(postId)}?shopId=${encodeURIComponent(shopId)}`, { method: "DELETE" });
  if (hasOk(json) && json.ok) return { ok: true };
  return failure(json);
}

/** 초안 목록 — GET /api/posts */
export async function listPostsRequest(shopId: string, kind?: PostKind): Promise<SaveResult<{ posts: ClientPost[] }>> {
  const query = new URLSearchParams({ shopId });
  if (kind) query.set("kind", kind);
  const { json } = await send(`/api/posts?${query.toString()}`, { method: "GET" });
  if (hasOk(json) && json.ok) return json as { ok: true; posts: ClientPost[] };
  return failure(json);
}
