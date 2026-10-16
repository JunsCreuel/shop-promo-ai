import "server-only";
import { PLANS } from "@/config/plans";
import { getSubscription, upsertSubscription } from "@/lib/db";
import { HttpError } from "@/lib/http";
import type { PlanId, SessionUser, Shop } from "@/lib/types";
import {
  billingKeyRefFor,
  cardTail,
  type BillingAccount,
  type BillingAccountPatch,
  type ChargeAttempt,
  type Checkout,
  type CheckoutPurpose,
} from "./account";
import { getBillingAccount, updateBillingAccount } from "./accountStore";
import { billingAvailability } from "./availability";
import { isOpenAttempt, newAttempt, sendAttempt, settleOpenAttempt, type ChargeOutcome } from "./charge";
import { billingKeyAad, encryptSecret } from "./crypto";
import { orderNameFor } from "./customer";
import type { BillingDeps } from "./deps";
import { safeEqual } from "./compare";
import type { CheckoutStart } from "./clientTypes";
import { firstOrderId, newCheckoutId } from "./ids";
import { refreshShopPages, withBillingLock } from "./lock";
import { billingLog } from "./log";
import { addMinutes, addMonthsKst } from "./period";
import { BILLING_PERIOD_MONTHS, CHECKOUT_TTL_MINUTES } from "./policy";
import { renewLocked } from "./renewal";
import { billingActionsFor } from "./rules";
import { CONFIG_ERROR_MESSAGE, PENDING_MESSAGE, cardRegisterFailMessage } from "./toss/messages";

/**
 * 카드 등록 → 첫 결제 흐름
 *
 *  1. startCheckout: 서버가 checkout(무작위 id, 요금제, 원장님 uid, 30분 유효)을 저장하고
 *     결제창에 필요한 값(clientKey, customerKey, 성공·실패 주소)을 돌려준다. 금액은 보내지 않는다.
 *  2. 브라우저가 토스 결제창(requestBillingAuth)을 연다. 카드 번호는 토스 창에만 입력된다.
 *  3. 성공 주소(/dashboard/billing/success?checkout=..&customerKey=..&authKey=..)로 돌아오면
 *     화면이 POST /api/billing/confirm 을 부른다 → confirmCheckout
 *  4. confirmCheckout: checkout·customerKey·로그인한 원장님을 확인 → 빌링키 발급 → 암호화해서 저장
 *     → 첫 달 요금 결제(금액은 서버 설정) → payments + subscriptions(+ shops.plan) 기록
 * 새로고침해서 다시 불러도 같은 결과를 돌려준다 (checkout 상태 + 같은 주문번호·멱등키).
 */

export type ConfirmResult =
  | { status: "paid"; message: string }
  | { status: "card_updated"; message: string }
  /** 결과를 아직 모름 → 화면이 "다시 확인하기" 를 보여 준다 */
  | { status: "pending"; message: string };

const BUSY_MESSAGE = "결제를 처리하고 있어요. 잠시 뒤 다시 시도해 주세요.";

export async function startCheckout(
  user: SessionUser,
  shop: Shop,
  input: { purpose: CheckoutPurpose; plan?: PlanId },
  deps: BillingDeps,
): Promise<CheckoutStart> {
  const now = deps.now();
  if (!billingAvailability(deps).cardBilling || !deps.clientKey) {
    throw new HttpError(503, "not_implemented", "지금은 카드 결제를 준비 중이에요. 담당 매니저에게 문의해 주세요.");
  }

  const [sub, existing] = await Promise.all([getSubscription(shop.id), getBillingAccount(shop.id)]);
  const flags = billingActionsFor({
    subscription: sub,
    hasCard: Boolean(existing?.billingKeyCipher),
    cardBilling: true,
    viewer: user.role,
    now,
  });
  if (input.purpose === "subscribe") {
    if (!flags.canSubscribe) throw new HttpError(409, "conflict", "이미 이용 중인 요금제가 있어요. 요금제 바꾸기를 써 주세요.");
    if (!input.plan || deps.priceOf(input.plan) === null) {
      throw new HttpError(400, "invalid_request", "아직 결제할 수 없는 요금제예요.");
    }
  } else if (!flags.canUpdateCard) {
    throw new HttpError(409, "conflict", "카드를 바꿀 수 있는 구독이 없어요.");
  }
  if (isOpenAttempt(existing?.charge ?? null)) {
    throw new HttpError(409, "conflict", "지난 결제 결과를 확인하고 있어요. 결과를 확인한 뒤 다시 시도해 주세요.");
  }

  const locked = await withBillingLock(shop.id, now, async () => {
    const checkout: Checkout = {
      id: newCheckoutId(),
      purpose: input.purpose,
      plan: input.purpose === "subscribe" ? (input.plan ?? null) : null,
      uid: user.uid,
      createdAt: now.toISOString(),
      expiresAt: addMinutes(now, CHECKOUT_TTL_MINUTES).toISOString(),
      state: "pending",
      resultCode: null,
      resultMessage: null,
    };
    const account = await updateBillingAccount(shop.id, { checkout }, now);
    return { checkout, customerKey: account.customerKey };
  });
  if (locked.busy) throw new HttpError(409, "conflict", BUSY_MESSAGE);

  const { checkout, customerKey } = locked.value;
  const id = encodeURIComponent(checkout.id);
  billingLog("info", "checkout.started", { shopId: shop.id, detail: input.purpose });
  return {
    clientKey: deps.clientKey,
    customerKey,
    successUrl: `${deps.appUrl}/dashboard/billing/success?checkout=${id}`,
    failUrl: `${deps.appUrl}/dashboard/billing?card=fail&checkout=${id}`,
    customerName: user.name ? user.name.slice(0, 100) : undefined,
    customerEmail: user.email ? user.email.slice(0, 100) : undefined,
  };
}

export interface ConfirmInput {
  checkoutId: string;
  /** 성공 주소로 받은 값 (카드 등록 직후 한 번만 필요) */
  customerKey?: string;
  authKey?: string;
}

export async function confirmCheckout(user: SessionUser, shop: Shop, input: ConfirmInput, deps: BillingDeps): Promise<ConfirmResult> {
  const locked = await withBillingLock(shop.id, deps.now(), () => confirmLocked(user, shop, input, deps));
  if (locked.busy) throw new HttpError(409, "conflict", BUSY_MESSAGE);
  return locked.value;
}

/**
 * checkout 을 실패로 적고 오류를 던진다.
 * status: 400 입력·시간 문제, 402 카드사 거절, 503 우리 쪽 설정 문제
 */
async function failCheckout(
  shopId: string,
  checkout: Checkout,
  code: string,
  message: string,
  now: Date,
  status: 400 | 402 | 503 = 400,
): Promise<never> {
  await updateBillingAccount(shopId, { checkout: { ...checkout, state: "failed", resultCode: code, resultMessage: message } }, now);
  billingLog("warn", "checkout.failed", { shopId, code });
  throw new HttpError(status, status === 503 ? "internal_error" : "invalid_request", message);
}

async function finishCheckout(shopId: string, checkout: Checkout, message: string, now: Date, extra: BillingAccountPatch = {}) {
  await updateBillingAccount(shopId, { ...extra, checkout: { ...checkout, state: "done", resultCode: null, resultMessage: message } }, now);
}

async function confirmLocked(user: SessionUser, shop: Shop, input: ConfirmInput, deps: BillingDeps): Promise<ConfirmResult> {
  let account = await getBillingAccount(shop.id);
  const checkout = account?.checkout ?? null;
  if (!account || !checkout || !safeEqual(checkout.id, input.checkoutId)) {
    throw new HttpError(404, "not_found", "결제 요청을 찾을 수 없어요. 처음부터 다시 시도해 주세요.");
  }
  if (checkout.uid !== user.uid) throw new HttpError(403, "forbidden", "결제를 시작한 계정으로 다시 시도해 주세요.");

  // 이미 끝난 결제 (새로고침 등) → 같은 결과
  if (checkout.state === "done") {
    return { status: checkout.purpose === "card" ? "card_updated" : "paid", message: checkout.resultMessage ?? "처리했어요." };
  }
  if (checkout.state === "failed") {
    throw new HttpError(400, "invalid_request", checkout.resultMessage ?? "결제를 마치지 못했어요. 처음부터 다시 시도해 주세요.");
  }

  // 1) 카드 등록(빌링키 발급) — 성공 주소로 돌아온 직후 한 번
  if (checkout.state === "pending") {
    account = await issueAndStoreKey(shop.id, account, checkout, input, deps);
  }
  const current = account.checkout ?? checkout;

  // 2-a) 카드만 바꾸기
  if (current.purpose === "card") return finishCardUpdate(shop.id, account, current, deps);

  // 2-b) 새로 시작: 첫 달 결제
  return chargeFirstPeriod(shop.id, user, account, current, deps);
}

/** authKey 로 빌링키를 받아 암호화해서 저장. checkout → key_issued */
async function issueAndStoreKey(
  shopId: string,
  account: BillingAccount,
  checkout: Checkout,
  input: ConfirmInput,
  deps: BillingDeps,
): Promise<BillingAccount> {
  const now = deps.now();
  if (now.getTime() > new Date(checkout.expiresAt).getTime()) {
    return failCheckout(shopId, checkout, "EXPIRED", "시간이 지나 결제를 마치지 못했어요. 처음부터 다시 시도해 주세요.", now);
  }
  if (!input.authKey || !input.customerKey) {
    throw new HttpError(400, "invalid_request", "카드 등록 정보가 없어요. 처음부터 다시 시도해 주세요.");
  }
  if (!safeEqual(input.customerKey, account.customerKey)) {
    billingLog("warn", "checkout.customer_key_mismatch", { shopId });
    throw new HttpError(400, "invalid_request", "카드 등록 정보가 맞지 않아요. 처음부터 다시 시도해 주세요.");
  }
  if (!deps.toss || !deps.encryptionKey) {
    throw new HttpError(503, "not_implemented", "지금은 카드 결제를 준비 중이에요.");
  }

  const issued = await deps.toss.issueBillingKey({ authKey: input.authKey, customerKey: account.customerKey });
  if (!issued.ok) {
    if (issued.kind === "unknown") {
      // 같은 authKey·멱등키로 다시 시도할 수 있게 checkout 은 pending 그대로 둔다
      billingLog("warn", "checkout.issue_unknown", { shopId, code: issued.code });
      throw new HttpError(503, "internal_error", "카드사 확인이 늦어지고 있어요. 잠시 뒤 다시 시도해 주세요.");
    }
    if (issued.kind === "config") return failCheckout(shopId, checkout, "CONFIG", CONFIG_ERROR_MESSAGE, now, 503);
    return failCheckout(shopId, checkout, issued.code, cardRegisterFailMessage(issued.code), now, 402);
  }

  const keyVersion = account.keyVersion + 1;
  const updated = await updateBillingAccount(
    shopId,
    {
      billingKeyCipher: encryptSecret(issued.data.billingKey, deps.encryptionKey, billingKeyAad(shopId)),
      keyVersion,
      card: { company: issued.data.cardCompany, numberTail: cardTail(issued.data.cardNumberMasked), cardType: issued.data.cardType },
      cardRegisteredAt: now.toISOString(),
      checkout: { ...checkout, state: "key_issued" },
    },
    now,
  );
  billingLog("info", "checkout.card_registered", { shopId });
  return updated;
}

async function finishCardUpdate(shopId: string, account: BillingAccount, checkout: Checkout, deps: BillingDeps): Promise<ConfirmResult> {
  const now = deps.now();
  const sub = await getSubscription(shopId);
  if (sub?.provider === "toss") {
    await upsertSubscription(shopId, { billingKeyRef: billingKeyRefFor(shopId, account.keyVersion) });
  }
  let message = "결제 카드를 바꿨어요. 다음 결제부터 이 카드로 결제돼요.";
  if (sub?.provider === "toss" && sub.status === "past_due") {
    // 연체 중이면 바꾼 카드로 바로 다시 결제해 본다
    const report = await renewLocked(shopId, deps, { force: true });
    if (report.result === "charged") message = "카드를 바꾸고 밀린 요금을 결제했어요.";
    else if (report.result === "declined") message = `카드는 바꿨지만 결제가 되지 않았어요. ${report.message ?? ""}`.trim();
    else if (report.result === "pending") message = `카드를 바꿨어요. ${PENDING_MESSAGE}`;
  }
  await finishCheckout(shopId, checkout, message, now);
  return { status: "card_updated", message };
}

async function chargeFirstPeriod(
  shopId: string,
  user: SessionUser,
  account: BillingAccount,
  checkout: Checkout,
  deps: BillingDeps,
): Promise<ConfirmResult> {
  const now = deps.now();
  const plan = checkout.plan;
  if (!plan) return failCheckout(shopId, checkout, "NO_PLAN", "요금제를 다시 골라 주세요.", now);
  const customer = { email: user.email || undefined, name: user.name || undefined };
  const previous = account.charge?.kind === "first" && account.charge.checkoutId === checkout.id ? account.charge : null;

  const fresh = async (prev: ChargeAttempt | null): Promise<ChargeOutcome> => {
    // 그 사이 매니저가 수동으로 켜는 등 상태가 바뀌었으면 결제하지 않는다
    const sub = await getSubscription(shopId);
    const flags = billingActionsFor({ subscription: sub, hasCard: true, cardBilling: true, viewer: user.role, now });
    if (!flags.canSubscribe) {
      return failCheckout(shopId, checkout, "ALREADY_ACTIVE", "이미 이용 중인 요금제가 있어서 결제하지 않았어요.", now);
    }
    const amount = deps.priceOf(plan);
    if (amount === null) return failCheckout(shopId, checkout, "PRICE_NOT_SET", "아직 결제할 수 없는 요금제예요.", now);
    const attemptNo = prev ? prev.attempt + 1 : 1;
    const attempt = newAttempt(
      {
        kind: "first",
        checkoutId: checkout.id,
        periodStart: now.toISOString(),
        periodEnd: addMonthsKst(now.toISOString(), BILLING_PERIOD_MONTHS),
        attempt: attemptNo,
        declines: 0,
        orderId: firstOrderId(checkout.id, attemptNo),
        plan,
        amount,
      },
      now,
    );
    return sendAttempt(shopId, account, attempt, deps, customer, orderNameFor(plan));
  };

  let outcome: ChargeOutcome;
  if (previous?.state === "paid") {
    outcome = { type: "paid", attempt: previous };
  } else if (isOpenAttempt(previous)) {
    const settled = await settleOpenAttempt(shopId, account, previous, deps, customer, orderNameFor(previous.plan));
    outcome = settled.type === "void" ? await fresh(settled.attempt) : settled;
  } else {
    outcome = await fresh(previous);
  }

  switch (outcome.type) {
    case "paid": {
      const { attempt } = outcome;
      await upsertSubscription(shopId, {
        plan: attempt.plan,
        status: "active",
        provider: "toss",
        currentPeriodEnd: attempt.periodEnd,
        nextBillingAt: attempt.periodEnd,
        cancelAtPeriodEnd: false,
        canceledAt: null,
        pastDueSince: null,
        billingKeyRef: billingKeyRefFor(shopId, account.keyVersion),
        // customerKey 는 billingAccounts 에만 둔다 (비밀값을 한 곳에만)
        customerKey: null,
      });
      const message = `${PLANS[attempt.plan].name} 요금제를 시작했어요. 다음 결제일에 자동으로 결제돼요.`;
      await finishCheckout(shopId, checkout, message, now, { seriesId: checkout.id, pendingPlan: null });
      await refreshShopPages(shopId);
      billingLog("info", "checkout.subscribed", { shopId });
      return { status: "paid", message };
    }
    case "declined":
      return failCheckout(shopId, checkout, outcome.code, outcome.message, now, 402);
    case "config_error":
      return failCheckout(shopId, checkout, "CONFIG", CONFIG_ERROR_MESSAGE, now, 503);
    case "unknown":
    case "void":
      return { status: "pending", message: PENDING_MESSAGE };
  }
}
