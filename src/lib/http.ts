import { NextResponse } from "next/server";
import type { z } from "zod";
import type { AiFailureReason, AiResult, QuotaRemaining } from "@/lib/ai/types";
import { getAppUrl } from "@/lib/env";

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
 * readJson 은 "우리 사이트 화면에서 보낸 JSON 요청"만 받는다 (assertSameOrigin + Content-Type 확인).
 * 본문이 없는 요청(DELETE 등)이나 JSON 이 아닌 요청(사진 올리기 등)은 assertSameOrigin(request) 를 직접 부른다.
 *
 * AI API(/api/ai/*)는 응답 모양이 다르다 (AiResult: ok/reason/message/remaining).
 * 그래서 AI API 의 catch 에서는 handleRouteError 대신 handleAiRouteError 를 쓴다.
 * requireApiUser·assertCanAccessShop 이 던진 HttpError(401/403/404)도 AiResult 모양으로 바뀐다.
 */

export type ApiErrorCode =
  | "unauthorized" // 로그인 필요
  | "forbidden" // 권한 없음
  | "consent_required" // 처음 가입: 약관 동의 필요 (구글 로그인)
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

/** 요청을 받은 우리 서버 주소들 (APP_URL, 그리고 요청이 들어온 Host) */
function ownHosts(request: Request): string[] {
  const hosts: string[] = [];
  try {
    hosts.push(new URL(getAppUrl()).host.toLowerCase());
  } catch {
    // APP_URL 이 잘못 적혀 있으면 Host 만 본다
  }
  for (const name of ["host", "x-forwarded-host"]) {
    const value = request.headers.get(name);
    if (value) hosts.push(value.split(",")[0].trim().toLowerCase());
  }
  return hosts;
}

/**
 * 다른 사이트가 원장님 브라우저로 몰래 보낸 요청인지 확인한다 (CSRF 방지). 아니면 403.
 * - Sec-Fetch-Site(브라우저가 붙임)가 "same-origin"/"none" 이 아니면 거절
 * - Origin 이 있으면 우리 주소(APP_URL 이나 요청을 받은 Host)여야 한다
 * 서버끼리 부르는 요청(예약 작업)이나 테스트 도구는 두 헤더가 없어서 그대로 통과한다.
 */
export function assertSameOrigin(request: Request): void {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    throw new HttpError(403, "forbidden", "다른 사이트에서 보낸 요청은 받을 수 없어요.");
  }
  const origin = request.headers.get("origin");
  if (origin === null) return;
  let originHost: string | null = null;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    originHost = null; // "null" 같은 값
  }
  if (!originHost || !ownHosts(request).includes(originHost)) {
    throw new HttpError(403, "forbidden", "다른 사이트에서 보낸 요청은 받을 수 없어요.");
  }
}

/** Content-Type 이 application/json 인지 (다른 사이트의 일반 form 은 JSON 으로 보낼 수 없다) */
function isJsonContentType(request: Request): boolean {
  const type = request.headers.get("content-type") ?? "";
  return type.split(";")[0].trim().toLowerCase() === "application/json";
}

/**
 * 요청 본문(JSON)을 읽고 zod 스키마로 검사한다.
 * 다른 사이트에서 온 요청이면 403, JSON 이 아니면 415, 값이 틀리면 400.
 */
export async function readJson<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>> {
  assertSameOrigin(request);
  if (!isJsonContentType(request)) {
    throw new HttpError(415, "invalid_request", "요청 형식이 올바르지 않아요.");
  }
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
    case "consent_required":
      return "forbidden";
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
