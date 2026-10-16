import "server-only";
import { createPayment, updatePayment } from "@/lib/db";
import type { PlanId } from "@/lib/types";
import type { BillingAccount, ChargeAttempt } from "./account";
import { updateBillingAccount } from "./accountStore";
import { billingKeyAad, decryptSecret } from "./crypto";
import type { BillingDeps } from "./deps";
import { billingLog } from "./log";
import { UNKNOWN_RECHECK_MINUTES } from "./policy";
import { CONFIG_ERROR_MESSAGE, declineMessage } from "./toss/messages";
import type { TossPayment, TossResult } from "./toss/types";

/**
 * 결제 한 번 보내기 (첫 결제·정기결제 공통). 반드시 withBillingLock 안에서 부른다.
 *
 * 두 번 결제되지 않게 하는 방법
 * 1. 토스에 보내기 전에 시도(주문번호·금액)를 account.charge 에 저장한다 (state: in_flight).
 * 2. 토스에는 Idempotency-Key = 주문번호 를 붙인다. 같은 키로 다시 보내면 토스가 첫 결과를 돌려준다.
 * 3. 결과를 모르면(unknown) 같은 주문번호로만 다시 확인한다. 오래되면(10분) 주문번호로 조회해서
 *    "결제됨" 이면 그대로 기록하고, "없음" 이면 그때서야 새 주문번호를 쓴다.
 * 금액은 언제나 서버 설정(deps.priceOf)에서 정해져 attempt 에 들어 있다. 화면에서 온 값은 쓰지 않는다.
 */

export interface ChargeCustomer {
  email?: string;
  name?: string;
}

export type ChargeOutcome =
  | { type: "paid"; attempt: ChargeAttempt }
  | { type: "declined"; attempt: ChargeAttempt; code: string; message: string }
  | { type: "unknown"; attempt: ChargeAttempt }
  | { type: "config_error"; attempt: ChargeAttempt; code: string }
  /** 결과를 몰랐던 시도가 결제되지 않은 것으로 확인됨 → 새 시도를 해도 된다 */
  | { type: "void"; attempt: ChargeAttempt };

export interface NewAttemptSpec {
  kind: ChargeAttempt["kind"];
  checkoutId: string | null;
  periodStart: string;
  periodEnd: string;
  attempt: number;
  declines: number;
  orderId: string;
  plan: PlanId;
  amount: number;
}

export function newAttempt(spec: NewAttemptSpec, now: Date): ChargeAttempt {
  return { ...spec, paymentId: null, state: "in_flight", startedAt: now.toISOString(), lastCode: null };
}

function isoOrNow(value: string | null, now: Date): string {
  if (value) {
    const time = new Date(value).getTime();
    if (Number.isFinite(time)) return new Date(time).toISOString();
  }
  return now.toISOString();
}

/** 결과를 payments 와 account.charge 에 적는다 */
async function record(
  shopId: string,
  attempt: ChargeAttempt,
  result: TossResult<TossPayment>,
  deps: BillingDeps,
): Promise<ChargeOutcome> {
  const now = deps.now();
  const paymentId = attempt.paymentId;
  if (result.ok) {
    if (paymentId) {
      await updatePayment(paymentId, {
        status: "paid",
        pgPaymentId: result.data.paymentKey,
        paidAt: isoOrNow(result.data.approvedAt, now),
        failureCode: null,
        failureMessage: null,
      });
    }
    const done: ChargeAttempt = { ...attempt, state: "paid", lastCode: null };
    await updateBillingAccount(shopId, { charge: done }, now);
    billingLog("info", "charge.paid", { shopId, orderId: attempt.orderId });
    return { type: "paid", attempt: done };
  }

  if (result.kind === "declined") {
    const message = declineMessage(result.code);
    if (paymentId) await updatePayment(paymentId, { status: "failed", failureCode: result.code, failureMessage: message });
    const done: ChargeAttempt = { ...attempt, state: "declined", declines: attempt.declines + 1, lastCode: result.code };
    await updateBillingAccount(shopId, { charge: done }, now);
    billingLog("warn", "charge.declined", { shopId, orderId: attempt.orderId, code: result.code, httpStatus: result.httpStatus });
    return { type: "declined", attempt: done, code: result.code, message };
  }

  if (result.kind === "config") {
    if (paymentId) await updatePayment(paymentId, { status: "failed", failureCode: result.code, failureMessage: CONFIG_ERROR_MESSAGE });
    const done: ChargeAttempt = { ...attempt, state: "config_error", lastCode: result.code };
    await updateBillingAccount(shopId, { charge: done }, now);
    billingLog("error", "charge.config_error", { shopId, orderId: attempt.orderId, code: result.code, httpStatus: result.httpStatus });
    return { type: "config_error", attempt: done, code: result.code };
  }

  // 결과를 모름: 결제 기록은 pending 그대로 두고 다음에 같은 주문번호로 확인한다
  const open: ChargeAttempt = { ...attempt, state: "unknown", lastCode: result.code };
  await updateBillingAccount(shopId, { charge: open }, now);
  billingLog("warn", "charge.unknown", { shopId, orderId: attempt.orderId, code: result.code, httpStatus: result.httpStatus });
  return { type: "unknown", attempt: open };
}

/** 이 시도를 토스에 보낸다 (처음이든 다시 보내기든 같은 주문번호·멱등키) */
export async function sendAttempt(
  shopId: string,
  account: BillingAccount,
  attempt: ChargeAttempt,
  deps: BillingDeps,
  customer: ChargeCustomer,
  orderName: string,
): Promise<ChargeOutcome> {
  const now = deps.now();
  let current = attempt;

  // 1) 결제 기록(pending)과 시도를 먼저 저장한다 → 중간에 멈춰도 같은 주문번호로 이어서 확인할 수 있다
  if (!current.paymentId) {
    const payment = await createPayment({
      shopId,
      plan: current.plan,
      amount: current.amount,
      status: "pending",
      provider: "toss",
      method: "card",
      orderId: current.orderId,
    });
    current = { ...current, paymentId: payment.id };
  }
  current = { ...current, state: "in_flight" };
  await updateBillingAccount(shopId, { charge: current }, now);

  if (!deps.toss || !deps.encryptionKey || !account.billingKeyCipher) {
    return record(shopId, current, { ok: false, kind: "config", code: "BILLING_NOT_READY", message: "", httpStatus: null }, deps);
  }

  let billingKey: string;
  try {
    billingKey = decryptSecret(account.billingKeyCipher, deps.encryptionKey, billingKeyAad(shopId));
  } catch {
    return record(shopId, current, { ok: false, kind: "config", code: "BILLING_KEY_UNREADABLE", message: "", httpStatus: null }, deps);
  }

  const result = await deps.toss.chargeBillingKey({
    billingKey,
    customerKey: account.customerKey,
    amount: current.amount,
    orderId: current.orderId,
    orderName,
    customerEmail: customer.email || undefined,
    customerName: customer.name || undefined,
  });
  return record(shopId, current, result, deps);
}

/**
 * 결과를 모르는 지난 시도(in_flight / unknown)를 마무리한다.
 * - 보낸 지 오래됐으면(10분) 주문번호로 조회: 결제됨 → paid, 없음 → void(새로 해도 됨)
 * - 아직 얼마 안 됐으면 같은 멱등키로 다시 보낸다 (토스가 첫 결과를 돌려주거나 "처리 중")
 */
export async function settleOpenAttempt(
  shopId: string,
  account: BillingAccount,
  attempt: ChargeAttempt,
  deps: BillingDeps,
  customer: ChargeCustomer,
  orderName: string,
): Promise<ChargeOutcome> {
  const now = deps.now();
  const ageMs = now.getTime() - new Date(attempt.startedAt).getTime();
  if (ageMs < UNKNOWN_RECHECK_MINUTES * 60 * 1000 || !deps.toss) {
    return sendAttempt(shopId, account, attempt, deps, customer, orderName);
  }

  const found = await deps.toss.findPaymentByOrderId(attempt.orderId);
  if (!found.ok) {
    return record(shopId, attempt, { ...found, kind: "unknown" }, deps);
  }
  if (found.data && found.data.status === "DONE") {
    if (found.data.totalAmount !== attempt.amount) {
      billingLog("error", "charge.amount_mismatch", { shopId, orderId: attempt.orderId, detail: "확인 필요" });
      return record(shopId, attempt, { ok: false, kind: "unknown", code: "RESPONSE_MISMATCH", message: "", httpStatus: 200 }, deps);
    }
    return record(shopId, attempt, { ok: true, data: found.data }, deps);
  }
  if (found.data && !["ABORTED", "EXPIRED", "CANCELED"].includes(found.data.status)) {
    // 아직 진행 중인 상태 → 다음에 다시 확인
    return record(shopId, attempt, { ok: false, kind: "unknown", code: `STATUS_${found.data.status}`, message: "", httpStatus: 200 }, deps);
  }

  // 토스에 승인된 결제가 없다 → 돈이 나가지 않았다
  if (attempt.paymentId) {
    await updatePayment(attempt.paymentId, {
      status: "failed",
      failureCode: "NOT_CHARGED",
      failureMessage: "결제되지 않았어요. (확인됨)",
    });
  }
  const voided: ChargeAttempt = { ...attempt, state: "void", lastCode: "NOT_CHARGED" };
  await updateBillingAccount(shopId, { charge: voided }, now);
  billingLog("info", "charge.void", { shopId, orderId: attempt.orderId });
  return { type: "void", attempt: voided };
}

/** 지난 시도가 아직 끝나지 않았는지 */
export function isOpenAttempt(attempt: ChargeAttempt | null): attempt is ChargeAttempt {
  return attempt !== null && (attempt.state === "in_flight" || attempt.state === "unknown");
}
