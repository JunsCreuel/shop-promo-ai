import { NextResponse } from "next/server";
import type { z } from "zod";
import type { AiFailureReason, AiResult, QuotaRemaining } from "@/lib/ai/types";

/**
 * API(Route Handler)에서 쓰는 오류·응답 도우미.
 *
 * 사용 예:
 *   export async function POST(request: Request) {
 *     try {
 *       const user = await requireApiUser();
 *       const body = await readJson(request, mySchema);
 *       ...
 *       return NextResponse.json({ ok: true });
 *     } catch (err) {
 *       return handleRouteError(err);
 *     }
 *   }
 *
 * AI API(/api/ai/*)는 응답 모양이 다르다 (AiResult: ok/reason/message/remaining).
 * 그래서 AI API 의 catch 에서는 handleRouteError 대신 handleAiRouteError 를 쓴다.
 * requireApiUser·assertCanAccessShop 이 던진 HttpError(401/403/404)도 AiResult 모양으로 바뀐다.
 */

export type ApiErrorCode =
  | "unauthorized" // 로그인 필요
  | "forbidden" // 권한 없음
  | "not_found"
  | "invalid_request" // 입력값 오류
  | "conflict" // 이미 있음 (예: 가게 주소 중복)
  | "plan_not_allowed" // 요금제에서 쓸 수 없는 기능
  | "quota_exceeded" // 생성 횟수 초과
  | "not_implemented" // 아직 만들지 않은 기능
  | "internal_error";

/** API 오류 응답의 모양. 모든 모듈이 같은 모양을 쓴다. */
export interface ApiErrorBody {
  ok: false;
  code: ApiErrorCode;
  /** 원장님께 그대로 보여 줄 수 있는 한국어 문장 */
  message: string;
}

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function jsonError(status: number, code: ApiErrorCode, message: string) {
  const body: ApiErrorBody = { ok: false, code, message };
  return NextResponse.json(body, { status });
}

/** try/catch 의 catch 에서 부른다. 예상한 오류(HttpError)는 그대로, 나머지는 500. */
export function handleRouteError(err: unknown) {
  if (err instanceof HttpError) {
    return jsonError(err.status, err.code, err.message);
  }
  console.error("[api] 예상하지 못한 오류", err);
  return jsonError(500, "internal_error", "잠시 후 다시 시도해 주세요.");
}

/** 요청 본문(JSON)을 읽고 zod 스키마로 검사한다. 틀리면 400. */
export async function readJson<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new HttpError(400, "invalid_request", "요청 형식이 올바르지 않아요.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new HttpError(400, "invalid_request", "입력값을 다시 확인해 주세요.");
  }
  return parsed.data;
}

/** 아직 만들지 않은 API 자리 (각 모듈이 바꿔 끼운다). */
export function notImplemented(moduleName: string) {
  return jsonError(501, "not_implemented", `준비 중인 기능이에요. (${moduleName})`);
}

// ─────────────────────────────────────────────────────────────
// AI API 전용 (/api/ai/*) — 응답은 언제나 AiResult 모양
// ─────────────────────────────────────────────────────────────

/** AI API 실패 응답의 모양 (AiResult 의 ok:false 쪽) */
export type AiErrorBody = Extract<AiResult<unknown>, { ok: false }>;

/** HttpError 의 code → AiResult 의 reason. 이름이 같은 것은 그대로, 나머지는 가까운 것으로. */
export function aiReasonFor(code: ApiErrorCode): AiFailureReason {
  switch (code) {
    case "conflict":
      return "invalid_request";
    default:
      return code;
  }
}

/** AI API 실패 응답을 만든다. 예: aiErrorResponse(429, "quota_exceeded", "이번 달 횟수를 다 썼어요.", { remaining }) */
export function aiErrorResponse(
  status: number,
  reason: AiFailureReason,
  message: string,
  extra: { remaining?: QuotaRemaining | null; missingInfo?: string[] } = {},
) {
  const body: AiErrorBody = { ok: false, reason, message, remaining: extra.remaining ?? null };
  if (extra.missingInfo) body.missingInfo = extra.missingInfo;
  return NextResponse.json(body, { status });
}

/** AI API 의 catch 에서 부른다. HttpError 는 같은 상태 코드의 AiResult 실패로, 나머지는 500. */
export function handleAiRouteError(err: unknown) {
  if (err instanceof HttpError) {
    return aiErrorResponse(err.status, aiReasonFor(err.code), err.message);
  }
  console.error("[api/ai] 예상하지 못한 오류", err);
  return aiErrorResponse(500, "internal_error", "잠시 후 다시 시도해 주세요.");
}

/** 아직 만들지 않은 AI API 자리 (모듈 A 가 바꿔 끼운다). AiResult 모양의 501. */
export function aiNotImplemented(moduleName: string) {
  return aiErrorResponse(501, "not_implemented", `준비 중인 기능이에요. (${moduleName})`);
}
