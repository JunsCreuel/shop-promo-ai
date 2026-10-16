import { randomBytes } from "node:crypto";
import {
  paymentSchema,
  subscriptionSchema,
  type AppUser,
  type NewPaymentInput,
  type Payment,
  type PlanId,
  type Shop,
  type Subscription,
  type SubscriptionInput,
} from "@/lib/types";
import { billingAccountSchema, type BillingAccount, type BillingAccountPatch } from "../account";
import type { BillingDeps } from "../deps";
import { newCustomerKey } from "../ids";
import { LOCK_TTL_SECONDS } from "../policy";
import type { TossApi, TossBillingKey, TossChargeInput, TossPayment, TossResult } from "../toss/types";

/**
 * [테스트 전용] Firestore 대신 쓰는 메모리 저장소 + 가짜 토스.
 * 테스트 파일에서:
 *   vi.mock("@/lib/db", async () => (await import("@/lib/billing/testing/memoryStore")).memory.db);
 *   vi.mock("@/lib/billing/accountStore", async () => (await import("@/lib/billing/testing/memoryStore")).memory.accountStore);
 * 실제 저장소와 같은 규칙(전체 스키마로 검사, 구독을 바꾸면 shops.plan 도 바꿈)을 흉내 낸다.
 */

function clone<T>(value: T): T {
  return value === null || value === undefined ? value : (structuredClone(value) as T);
}

function withoutUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export function createMemoryStore() {
  const subscriptions = new Map<string, Subscription>();
  const payments = new Map<string, Payment>();
  const accounts = new Map<string, BillingAccount>();
  const shops = new Map<string, Shop>();
  const users = new Map<string, AppUser>();
  let clock = () => new Date();
  let seq = 0;

  const nowIso = () => clock().toISOString();

  const db = {
    async getSubscription(shopId: string) {
      return clone(subscriptions.get(shopId) ?? null);
    },
    async upsertSubscription(shopId: string, patch: Partial<Omit<SubscriptionInput, "shopId" | "createdAt" | "updatedAt">>) {
      const current = subscriptions.get(shopId) ?? { createdAt: nowIso() };
      const merged = subscriptionSchema.parse({ ...current, ...withoutUndefined(patch), shopId, updatedAt: nowIso() });
      const shop = shops.get(shopId);
      if (!shop) throw new Error(`no shop ${shopId}`); // 실제 저장소도 가게 문서가 없으면 실패한다
      subscriptions.set(shopId, merged);
      shops.set(shopId, { ...shop, plan: merged.plan });
      return clone(merged);
    },
    async listSubscriptions() {
      return [...subscriptions.values()].map(clone);
    },
    async listSubscriptionsDue(untilIso: string) {
      return [...subscriptions.values()]
        .filter((s) => (s.status === "active" || s.status === "past_due") && s.nextBillingAt !== null && s.nextBillingAt <= untilIso)
        .map(clone);
    },
    async createPayment(input: NewPaymentInput) {
      seq += 1;
      const id = `pay_${seq}`;
      const payment = paymentSchema.parse({ ...input, id, createdAt: nowIso(), updatedAt: nowIso() });
      payments.set(id, payment);
      return clone(payment);
    },
    async updatePayment(paymentId: string, patch: Partial<Omit<NewPaymentInput, "shopId" | "orderId">>) {
      const current = payments.get(paymentId);
      if (!current) throw new Error(`no payment ${paymentId}`);
      const merged = paymentSchema.parse({ ...current, ...withoutUndefined(patch), updatedAt: nowIso() });
      payments.set(paymentId, merged);
      return clone(merged);
    },
    async getPaymentByOrderId(orderId: string) {
      return clone([...payments.values()].find((p) => p.orderId === orderId) ?? null);
    },
    async listPaymentsByShop(shopId: string, options: { limit?: number } = {}) {
      return [...payments.values()]
        .filter((p) => p.shopId === shopId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, options.limit ?? 24)
        .map(clone);
    },
    async getShop(shopId: string) {
      return clone(shops.get(shopId) ?? null);
    },
    async getUser(uid: string) {
      return clone(users.get(uid) ?? null);
    },
  };

  function fresh(shopId: string): BillingAccount {
    return billingAccountSchema.parse({
      shopId,
      customerKey: newCustomerKey(),
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
  }

  const accountStore = {
    BILLING_ACCOUNTS_COLLECTION: "billingAccounts",
    async getBillingAccount(shopId: string) {
      return clone(accounts.get(shopId) ?? null);
    },
    async ensureBillingAccount(shopId: string) {
      if (!accounts.has(shopId)) accounts.set(shopId, fresh(shopId));
      return clone(accounts.get(shopId)!);
    },
    async updateBillingAccount(shopId: string, patch: BillingAccountPatch) {
      const current = accounts.get(shopId) ?? fresh(shopId);
      const merged = billingAccountSchema.parse({ ...current, ...withoutUndefined(patch), shopId, updatedAt: nowIso() });
      accounts.set(shopId, merged);
      return clone(merged);
    },
    async acquireBillingLock(shopId: string, now: Date = clock()) {
      const current = accounts.get(shopId) ?? fresh(shopId);
      if (current.lock && now.getTime() - new Date(current.lock.at).getTime() < LOCK_TTL_SECONDS * 1000) return null;
      seq += 1;
      const token = `lock_${seq}`;
      accounts.set(shopId, { ...current, lock: { token, at: now.toISOString() } });
      return token;
    },
    async releaseBillingLock(shopId: string, token: string) {
      const current = accounts.get(shopId);
      if (current?.lock?.token === token) accounts.set(shopId, { ...current, lock: null });
    },
  };

  return {
    subscriptions,
    payments,
    accounts,
    shops,
    users,
    db,
    accountStore,
    /** 저장소가 쓰는 "지금" (createdAt 등) */
    setClock(fn: () => Date) {
      clock = fn;
    },
    reset() {
      subscriptions.clear();
      payments.clear();
      accounts.clear();
      shops.clear();
      users.clear();
      seq = 0;
      clock = () => new Date();
    },
  };
}

/** 테스트 파일들이 같이 쓰는 하나의 메모리 저장소 */
export const memory = createMemoryStore();

// ─────────────────────────────────────────────────────────────
// 가짜 토스
// ─────────────────────────────────────────────────────────────

export type FakeChargeBehavior = (input: TossChargeInput) => TossResult<TossPayment> | Promise<TossResult<TossPayment>>;

export function createFakeToss() {
  /** 토스 쪽에서 실제로 승인된 결제 (주문번호 → 결제) */
  const approved = new Map<string, TossPayment>();
  /** 멱등키별 첫 응답 (토스는 같은 키면 첫 응답을 돌려준다) */
  const idempotent = new Map<string, TossResult<TossPayment>>();
  const chargeCalls: TossChargeInput[] = [];
  const issueCalls: Array<{ authKey: string; customerKey: string }> = [];
  let chargeBehavior: FakeChargeBehavior = (input) => ({
    ok: true,
    data: { paymentKey: `pk_${input.orderId}`, orderId: input.orderId, status: "DONE", totalAmount: input.amount, approvedAt: null },
  });
  let issueBehavior: (input: { authKey: string; customerKey: string }) => TossResult<TossBillingKey> = (input) => ({
    ok: true,
    data: {
      billingKey: `bk_secret_${input.customerKey}`,
      customerKey: input.customerKey,
      cardCompany: "현대",
      cardNumberMasked: "43301234****123*",
      cardType: "신용",
    },
  });
  let lookupBehavior: ((orderId: string) => TossResult<TossPayment | null>) | null = null;

  const api: TossApi = {
    async issueBillingKey(input) {
      issueCalls.push(input);
      return issueBehavior(input);
    },
    async chargeBillingKey(input) {
      chargeCalls.push(input);
      const cached = idempotent.get(input.orderId);
      if (cached) return cached;
      const result = await chargeBehavior(input);
      if (result.ok) approved.set(input.orderId, result.data);
      // 결과를 모르는 경우(네트워크)는 토스가 받았는지 알 수 없으므로 캐시하지 않는다
      if (result.ok || result.kind !== "unknown") idempotent.set(input.orderId, result);
      return result;
    },
    async findPaymentByOrderId(orderId) {
      if (lookupBehavior) return lookupBehavior(orderId);
      return { ok: true, data: approved.get(orderId) ?? null };
    },
  };

  return {
    api,
    approved,
    chargeCalls,
    issueCalls,
    onCharge(fn: FakeChargeBehavior) {
      chargeBehavior = fn;
    },
    onIssue(fn: typeof issueBehavior) {
      issueBehavior = fn;
    },
    onLookup(fn: typeof lookupBehavior) {
      lookupBehavior = fn;
    },
    /** 토스가 결제는 했는데 우리 쪽에 응답이 오지 않은 상황 */
    chargeButLoseResponse() {
      chargeBehavior = (input) => {
        approved.set(input.orderId, {
          paymentKey: `pk_${input.orderId}`,
          orderId: input.orderId,
          status: "DONE",
          totalAmount: input.amount,
          approvedAt: null,
        });
        idempotent.set(input.orderId, { ok: true, data: approved.get(input.orderId)! });
        return { ok: false, kind: "unknown", code: "TIMEOUT", message: "", httpStatus: null };
      };
    },
  };
}

/** [테스트 전용] 시험용 금액. 실제 요금제 가격이 아니다 (가격은 아직 정하지 않음). */
export const TEST_PRICES: Record<PlanId, number> = { lite: 1100, standard: 2200, premium: 3300 };

export function createTestDeps(toss: TossApi, clock: { now: Date }, over: Partial<BillingDeps> = {}): BillingDeps {
  return {
    now: () => clock.now,
    toss,
    clientKey: "test_ck_dummy",
    testMode: true,
    priceOf: (plan) => TEST_PRICES[plan],
    encryptionKey: randomBytes(32),
    appUrl: "http://localhost:3000",
    ...over,
  };
}
