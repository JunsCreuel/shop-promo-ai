import "server-only";
import { z } from "zod";
import { issueIdempotencyKey } from "../ids";
import { billingLog } from "../log";
import type { TossApi, TossBillingKey, TossChargeInput, TossFailure, TossFailureKind, TossPayment, TossResult } from "./types";

/**
 * 토스페이먼츠 API 를 부르는 서버 전용 도우미.
 *
 * - 인증: Basic base64("{시크릿 키}:") — 콜론을 꼭 붙인다 (토스 문서).
 * - 자동결제 승인은 최대 60초 걸린다 → 시간 제한 65초.
 * - 결제 요청에는 Idempotency-Key(멱등키 = orderId)를 붙인다. 같은 요청을 다시 보내도 한 번만 결제된다 (15일 유효).
 * - 결과를 모르면(네트워크 끊김·시간 초과·5xx) kind: "unknown" 으로 돌려준다. 절대 "성공"으로 짐작하지 않는다.
 * - 성공 응답도 주문번호·금액이 우리가 보낸 것과 같은지 확인한다 (다르면 unknown + 기록).
 * - 시크릿 키·빌링키·customerKey·authKey 는 로그에 남기지 않는다.
 */

export const TOSS_API_BASE_URL = "https://api.tosspayments.com";

const CHARGE_TIMEOUT_MS = 65_000;
const ISSUE_TIMEOUT_MS = 30_000;
const LOOKUP_TIMEOUT_MS = 15_000;

/** 우리 쪽 설정·데이터 문제 (원장님 카드 문제가 아님) */
const CONFIG_CODES = new Set([
  "UNAUTHORIZED_KEY",
  "INVALID_API_KEY",
  "INCORRECT_BASIC_AUTH_FORMAT",
  "NOT_SUPPORTED_METHOD",
  "NOT_FOUND_TERMINAL_ID",
  "NOT_REGISTERED_BUSINESS",
  "INVALID_UNREGISTERED_SUBMALL",
  "NOT_MATCHES_CUSTOMER_KEY",
  "INVALID_REQUEST",
  "INVALID_API_VERSION",
  "API_VERSION_UPDATE_NEEDED",
  "BELOW_MINIMUM_AMOUNT",
  "BELOW_ZERO_AMOUNT",
  "INVALID_IDEMPOTENCY_KEY",
]);

/** 아직 처리 중이거나 토스·카드사 쪽 일시 오류 → 결과를 모름 */
const UNKNOWN_CODES = new Set([
  "IDEMPOTENT_REQUEST_PROCESSING",
  "ALREADY_PROCESSING_REQUEST",
  "FORBIDDEN_CONSECUTIVE_REQUEST",
  "PROVIDER_ERROR",
  "FAILED_INTERNAL_SYSTEM_PROCESSING",
  "FAILED_PAYMENT_INTERNAL_SYSTEM_PROCESSING",
  "FAILED_DB_PROCESSING",
  "FAILED_CARD_COMPANY_RESPONSE",
  "UNKNOWN_PAYMENT_ERROR",
]);

/** 결제 상태 중 "돈이 나가지 않고 끝난" 상태 */
const FINAL_NOT_PAID_STATUSES = new Set(["ABORTED", "EXPIRED", "CANCELED", "PARTIAL_CANCELED"]);

export interface TossClientOptions {
  secretKey: string;
  /** 테스트에서 가짜 fetch 를 넣는다 */
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}

// ── 응답 모양 (zod) ──
const errorBodySchema = z.object({ code: z.string().optional(), message: z.string().optional() }).passthrough();
const billingBodySchema = z
  .object({
    billingKey: z.string().min(1).max(200),
    customerKey: z.string().min(1),
    cardCompany: z.string().nullish(),
    cardNumber: z.string().nullish(),
    card: z
      .object({ number: z.string().nullish(), cardType: z.string().nullish(), issuerCode: z.string().nullish() })
      .passthrough()
      .nullish(),
  })
  .passthrough();
const paymentBodySchema = z
  .object({
    paymentKey: z.string().min(1).max(200),
    orderId: z.string().min(1),
    status: z.string().min(1),
    totalAmount: z.number(),
    approvedAt: z.string().nullish(),
  })
  .passthrough();

type RawResponse = { kind: "response"; status: number; json: unknown } | { kind: "network"; code: "TIMEOUT" | "NETWORK_ERROR" };

/** 오류 문장 정리: 제어 문자 빼고 짧게 */
function shortText(value: unknown, max = 200): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}

/** HTTP 상태와 토스 오류 코드로 실패 종류를 정한다 */
export function classifyTossError(httpStatus: number, code: string): TossFailureKind {
  if (httpStatus === 401 || CONFIG_CODES.has(code)) return "config";
  if (httpStatus === 409 || httpStatus === 429 || httpStatus >= 500 || UNKNOWN_CODES.has(code)) return "unknown";
  return "declined";
}

function failure(kind: TossFailureKind, code: string, message: string, httpStatus: number | null): TossFailure {
  return { ok: false, kind, code, message, httpStatus };
}

function failureFromResponse(res: { status: number; json: unknown }): TossFailure {
  const parsed = errorBodySchema.safeParse(res.json);
  const code = shortText(parsed.success ? parsed.data.code : "", 80) || `HTTP_${res.status}`;
  const message = parsed.success ? shortText(parsed.data.message) : "";
  return failure(classifyTossError(res.status, code), code, message, res.status);
}

export function createTossClient(options: TossClientOptions): TossApi {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = (options.baseUrl ?? TOSS_API_BASE_URL).replace(/\/+$/, "");
  const authorization = `Basic ${Buffer.from(`${options.secretKey}:`, "utf8").toString("base64")}`;

  async function call(
    method: "GET" | "POST",
    path: string,
    init: { body?: unknown; idempotencyKey?: string; timeoutMs: number },
  ): Promise<RawResponse> {
    const headers: Record<string, string> = { Authorization: authorization };
    if (init.body !== undefined) headers["Content-Type"] = "application/json";
    if (init.idempotencyKey) headers["Idempotency-Key"] = init.idempotencyKey;
    let res: Response;
    try {
      res = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: AbortSignal.timeout(init.timeoutMs),
        cache: "no-store",
      });
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      return { kind: "network", code: timedOut ? "TIMEOUT" : "NETWORK_ERROR" };
    }
    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      json = null; // JSON 이 아닌 응답 (게이트웨이 오류 페이지 등)
    }
    return { kind: "response", status: res.status, json };
  }

  function networkFailure(raw: { code: "TIMEOUT" | "NETWORK_ERROR" }): TossFailure {
    return failure("unknown", raw.code, "토스페이먼츠와 연결하지 못했어요.", null);
  }

  /** 200 응답의 결제가 우리가 보낸 주문·금액과 같은지 보고 결과를 정한다 */
  function judgePayment(json: unknown, expected: { orderId: string; amount?: number }): TossResult<TossPayment> {
    const parsed = paymentBodySchema.safeParse(json);
    if (!parsed.success) return failure("unknown", "INVALID_RESPONSE", "결제 응답을 읽지 못했어요.", 200);
    const p = parsed.data;
    if (p.orderId !== expected.orderId || (expected.amount !== undefined && p.totalAmount !== expected.amount)) {
      billingLog("error", "toss.response_mismatch", { orderId: expected.orderId, detail: "주문번호 또는 금액이 다름 (확인 필요)" });
      return failure("unknown", "RESPONSE_MISMATCH", "결제 응답이 요청과 달라요.", 200);
    }
    const payment: TossPayment = {
      paymentKey: p.paymentKey,
      orderId: p.orderId,
      status: p.status,
      totalAmount: p.totalAmount,
      approvedAt: p.approvedAt ?? null,
    };
    if (p.status === "DONE") return { ok: true, data: payment };
    if (FINAL_NOT_PAID_STATUSES.has(p.status)) return failure("declined", `STATUS_${p.status}`, "결제가 완료되지 않았어요.", 200);
    return failure("unknown", `STATUS_${p.status}`, "결제가 아직 끝나지 않았어요.", 200);
  }

  async function findPaymentByOrderId(orderId: string): Promise<TossResult<TossPayment | null>> {
    const raw = await call("GET", `/v1/payments/orders/${encodeURIComponent(orderId)}`, { timeoutMs: LOOKUP_TIMEOUT_MS });
    if (raw.kind === "network") return networkFailure(raw);
    if (raw.status === 404) return { ok: true, data: null };
    if (raw.status !== 200) {
      const f = failureFromResponse(raw);
      // 조회 실패는 "결과를 모름" 으로만 다룬다 (설정 오류는 그대로)
      return f.kind === "config" ? f : { ...f, kind: "unknown" };
    }
    const parsed = paymentBodySchema.safeParse(raw.json);
    if (!parsed.success || parsed.data.orderId !== orderId) {
      return failure("unknown", "INVALID_RESPONSE", "결제 조회 응답을 읽지 못했어요.", 200);
    }
    const p = parsed.data;
    return {
      ok: true,
      data: { paymentKey: p.paymentKey, orderId: p.orderId, status: p.status, totalAmount: p.totalAmount, approvedAt: p.approvedAt ?? null },
    };
  }

  return {
    async issueBillingKey({ authKey, customerKey }) {
      const raw = await call("POST", "/v1/billing/authorizations/issue", {
        body: { authKey, customerKey },
        idempotencyKey: issueIdempotencyKey(authKey),
        timeoutMs: ISSUE_TIMEOUT_MS,
      });
      if (raw.kind === "network") return networkFailure(raw);
      if (raw.status !== 200) return failureFromResponse(raw);
      const parsed = billingBodySchema.safeParse(raw.json);
      if (!parsed.success) return failure("unknown", "INVALID_RESPONSE", "카드 등록 응답을 읽지 못했어요.", 200);
      if (parsed.data.customerKey !== customerKey) {
        billingLog("error", "toss.issue_customer_mismatch", { detail: "customerKey 가 다름 (확인 필요)" });
        return failure("config", "CUSTOMER_KEY_MISMATCH", "카드 등록 응답이 요청과 달라요.", 200);
      }
      const masked = parsed.data.card?.number ?? parsed.data.cardNumber ?? "";
      const data: TossBillingKey = {
        billingKey: parsed.data.billingKey,
        customerKey: parsed.data.customerKey,
        cardCompany: shortText(parsed.data.cardCompany ?? "", 20),
        cardNumberMasked: shortText(masked, 30),
        cardType: shortText(parsed.data.card?.cardType ?? "", 10),
      };
      return { ok: true, data };
    },

    async chargeBillingKey(input: TossChargeInput) {
      const body: Record<string, unknown> = {
        customerKey: input.customerKey,
        amount: input.amount,
        orderId: input.orderId,
        orderName: input.orderName.slice(0, 100),
      };
      if (input.customerEmail) body.customerEmail = input.customerEmail.slice(0, 100);
      if (input.customerName) body.customerName = input.customerName.slice(0, 100);

      const raw = await call("POST", `/v1/billing/${encodeURIComponent(input.billingKey)}`, {
        body,
        idempotencyKey: input.orderId,
        timeoutMs: CHARGE_TIMEOUT_MS,
      });
      if (raw.kind === "network") return networkFailure(raw);
      if (raw.status === 200) return judgePayment(raw.json, { orderId: input.orderId, amount: input.amount });

      const f = failureFromResponse(raw);
      if (f.code === "DUPLICATED_ORDER_ID") {
        // 이미 승인(또는 취소)된 주문번호 → 토스에 다시 물어서 결과를 정한다
        const found = await findPaymentByOrderId(input.orderId);
        if (!found.ok) return { ...found, kind: "unknown" };
        if (!found.data) return failure("unknown", f.code, f.message, f.httpStatus);
        return judgePayment(
          { ...found.data, approvedAt: found.data.approvedAt },
          { orderId: input.orderId, amount: input.amount },
        );
      }
      return f;
    },

    findPaymentByOrderId,
  };
}
