import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyTossError, createTossClient } from "./client";

/**
 * 토스 API 도우미 테스트 — fetch 를 가짜로 바꿔서 실제 토스에는 보내지 않는다.
 */

const SECRET = "test_sk_dummy_secret";

type FetchArgs = [string, RequestInit];

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function fakeFetch(...responses: Array<Response | Error>) {
  const calls: FetchArgs[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push([String(url), init ?? {}]);
    const next = responses.shift();
    if (!next) throw new Error("no more responses");
    if (next instanceof Error) throw next;
    return next;
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

const chargeInput = {
  billingKey: "bk/secret+key=",
  customerKey: "ck_customer",
  amount: 1100,
  orderId: "r_series_20261116_1",
  orderName: "시험 요금제 1개월",
  customerEmail: "owner@example.com",
};

const donePayment = {
  paymentKey: "pay_123",
  orderId: chargeInput.orderId,
  status: "DONE",
  totalAmount: 1100,
  approvedAt: "2026-11-16T10:00:00+09:00",
  card: { number: "43301234****123*" },
};

afterEach(() => vi.restoreAllMocks());

describe("chargeBillingKey (자동결제 승인)", () => {
  it("성공: Basic 인증(시크릿 키 + 콜론), 멱등키 = 주문번호, 결제 결과를 돌려준다", async () => {
    const { fn, calls } = fakeFetch(jsonResponse(200, donePayment));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    const result = await toss.chargeBillingKey(chargeInput);

    expect(result).toEqual({
      ok: true,
      data: { paymentKey: "pay_123", orderId: chargeInput.orderId, status: "DONE", totalAmount: 1100, approvedAt: donePayment.approvedAt },
    });
    const [url, init] = calls[0];
    expect(url).toBe(`https://api.tosspayments.com/v1/billing/${encodeURIComponent(chargeInput.billingKey)}`);
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Basic ${Buffer.from(`${SECRET}:`).toString("base64")}`);
    expect(headers["Idempotency-Key"]).toBe(chargeInput.orderId);
    const body = JSON.parse(String(init.body));
    expect(body).toEqual({
      customerKey: "ck_customer",
      amount: 1100,
      orderId: chargeInput.orderId,
      orderName: chargeInput.orderName,
      customerEmail: "owner@example.com",
    });
    expect(body).not.toHaveProperty("billingKey");
  });

  it("카드 거절: declined + 토스 코드", async () => {
    const { fn } = fakeFetch(jsonResponse(403, { code: "REJECT_CARD_PAYMENT", message: "한도초과 혹은 잔액부족으로 결제에 실패했습니다." }));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    const result = await toss.chargeBillingKey(chargeInput);
    expect(result).toMatchObject({ ok: false, kind: "declined", code: "REJECT_CARD_PAYMENT", httpStatus: 403 });
  });

  it("네트워크 오류: unknown (성공으로 짐작하지 않음)", async () => {
    const { fn } = fakeFetch(new TypeError("fetch failed"));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    const result = await toss.chargeBillingKey(chargeInput);
    expect(result).toMatchObject({ ok: false, kind: "unknown", code: "NETWORK_ERROR", httpStatus: null });
  });

  it("시간 초과: unknown TIMEOUT", async () => {
    const err = new Error("timed out");
    err.name = "TimeoutError";
    const { fn } = fakeFetch(err);
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    expect(await toss.chargeBillingKey(chargeInput)).toMatchObject({ ok: false, kind: "unknown", code: "TIMEOUT" });
  });

  it("토스 서버 오류(5xx)·JSON 아닌 응답: unknown", async () => {
    const { fn } = fakeFetch(new Response("<html>bad gateway</html>", { status: 502 }));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    expect(await toss.chargeBillingKey(chargeInput)).toMatchObject({ ok: false, kind: "unknown", code: "HTTP_502" });
  });

  it("잘못된 시크릿 키: config (원장님 카드 탓이 아님)", async () => {
    const { fn } = fakeFetch(jsonResponse(401, { code: "UNAUTHORIZED_KEY", message: "인증되지 않은 시크릿 키 혹은 클라이언트 키 입니다." }));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    expect(await toss.chargeBillingKey(chargeInput)).toMatchObject({ ok: false, kind: "config", code: "UNAUTHORIZED_KEY" });
  });

  it("처리 중(409 멱등 요청 처리 중): unknown", async () => {
    const { fn } = fakeFetch(jsonResponse(409, { code: "IDEMPOTENT_REQUEST_PROCESSING", message: "이전 멱등 요청이 처리중입니다." }));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    expect(await toss.chargeBillingKey(chargeInput)).toMatchObject({ ok: false, kind: "unknown" });
  });

  it("응답의 금액·주문번호가 다르면 성공으로 보지 않는다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { fn } = fakeFetch(jsonResponse(200, { ...donePayment, totalAmount: 1 }));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    expect(await toss.chargeBillingKey(chargeInput)).toMatchObject({ ok: false, kind: "unknown", code: "RESPONSE_MISMATCH" });
  });

  it("이미 쓴 주문번호(DUPLICATED_ORDER_ID)면 주문번호로 조회해서 결과를 정한다", async () => {
    const { fn, calls } = fakeFetch(
      jsonResponse(400, { code: "DUPLICATED_ORDER_ID", message: "이미 승인 및 취소가 진행된 중복된 주문번호 입니다." }),
      jsonResponse(200, donePayment),
    );
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    const result = await toss.chargeBillingKey(chargeInput);
    expect(result.ok).toBe(true);
    expect(calls[1][0]).toBe(`https://api.tosspayments.com/v1/payments/orders/${chargeInput.orderId}`);
    expect(calls[1][1].method).toBe("GET");
  });

  it("로그에 시크릿 키·빌링키·customerKey 가 남지 않는다", async () => {
    const logs: string[] = [];
    for (const level of ["info", "warn", "error"] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void logs.push(args.map(String).join(" ")));
    }
    const { fn } = fakeFetch(jsonResponse(200, { ...donePayment, orderId: "other" }), new TypeError("x"));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    await toss.chargeBillingKey(chargeInput);
    await toss.chargeBillingKey(chargeInput);
    const all = logs.join("\n");
    expect(all).not.toContain(SECRET);
    expect(all).not.toContain(chargeInput.billingKey);
    expect(all).not.toContain(chargeInput.customerKey);
  });
});

describe("issueBillingKey (빌링키 발급)", () => {
  it("성공: 빌링키와 가린 카드 정보", async () => {
    const { fn, calls } = fakeFetch(
      jsonResponse(200, {
        mId: "tosspayments",
        customerKey: "ck_customer",
        billingKey: "bk_issued",
        cardCompany: "현대",
        card: { issuerCode: "61", number: "43301234****123*", cardType: "신용" },
      }),
    );
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    const result = await toss.issueBillingKey({ authKey: "auth_1", customerKey: "ck_customer" });
    expect(result).toEqual({
      ok: true,
      data: { billingKey: "bk_issued", customerKey: "ck_customer", cardCompany: "현대", cardNumberMasked: "43301234****123*", cardType: "신용" },
    });
    expect(calls[0][0]).toBe("https://api.tosspayments.com/v1/billing/authorizations/issue");
    expect(JSON.parse(String(calls[0][1].body))).toEqual({ authKey: "auth_1", customerKey: "ck_customer" });
    const headers = calls[0][1].headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toMatch(/^issue_[0-9a-f]{64}$/);
    expect(headers["Idempotency-Key"]).not.toContain("auth_1");
  });

  it("다른 customerKey 로 발급된 응답은 받지 않는다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { fn } = fakeFetch(jsonResponse(200, { customerKey: "someone_else", billingKey: "bk" }));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    expect(await toss.issueBillingKey({ authKey: "a", customerKey: "ck_customer" })).toMatchObject({ ok: false, kind: "config" });
  });

  it("카드 거절: declined", async () => {
    const { fn } = fakeFetch(jsonResponse(400, { code: "INVALID_CARD_EXPIRATION", message: "카드 정보를 다시 확인해주세요." }));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    expect(await toss.issueBillingKey({ authKey: "a", customerKey: "ck" })).toMatchObject({ ok: false, kind: "declined", code: "INVALID_CARD_EXPIRATION" });
  });
});

describe("findPaymentByOrderId", () => {
  it("없으면(404) data: null", async () => {
    const { fn } = fakeFetch(jsonResponse(404, { code: "NOT_FOUND_PAYMENT", message: "존재하지 않는 결제 정보 입니다." }));
    const toss = createTossClient({ secretKey: SECRET, fetchImpl: fn });
    expect(await toss.findPaymentByOrderId("r_x_1")).toEqual({ ok: true, data: null });
  });
});

describe("classifyTossError", () => {
  it("상태·코드로 종류를 정한다", () => {
    expect(classifyTossError(401, "UNAUTHORIZED_KEY")).toBe("config");
    expect(classifyTossError(400, "NOT_SUPPORTED_METHOD")).toBe("config");
    expect(classifyTossError(500, "FAILED_INTERNAL_SYSTEM_PROCESSING")).toBe("unknown");
    expect(classifyTossError(400, "ALREADY_PROCESSING_REQUEST")).toBe("unknown");
    expect(classifyTossError(403, "REJECT_CARD_PAYMENT")).toBe("declined");
    expect(classifyTossError(400, "INVALID_STOPPED_CARD")).toBe("declined");
  });
});
