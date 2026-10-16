import { shopSchema, subscriptionSchema, type AppUser, type PlanId, type SessionUser, type Subscription } from "@/lib/types";
import { billingAccountSchema } from "../account";
import { billingKeyAad, encryptSecret } from "../crypto";
import type { BillingDeps } from "../deps";
import { memory } from "./memoryStore";

/** [테스트 전용] 메모리 저장소에 가게·사람·구독을 넣는 도우미 */

export const BILLING_KEY_PLAIN = "bk_plain_secret_value";

export function owner(uid: string, over: Partial<AppUser> = {}): SessionUser {
  return { uid, role: "owner", name: "박지은", email: `${uid}@example.com`, phone: "", createdAt: "2026-10-01T00:00:00.000Z", ...over };
}

export function manager(uid = "modf-manager"): SessionUser {
  return { uid, role: "manager", name: "김하늘", email: "manager@example.com", phone: "", createdAt: "2026-10-01T00:00:00.000Z" };
}

export function seedShop(shopId: string, ownerUser: SessionUser, plan: PlanId = "lite") {
  const shop = shopSchema.parse({
    id: shopId,
    ownerUid: ownerUser.uid,
    name: `가게 ${shopId}`,
    plan,
    slug: `${shopId}-slug`,
    managerMemo: "매니저만 보는 메모",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  });
  memory.shops.set(shopId, shop);
  memory.users.set(ownerUser.uid, ownerUser);
  return shop;
}

export function seedSubscription(shopId: string, over: Partial<Subscription>): Subscription {
  const sub = subscriptionSchema.parse({
    shopId,
    plan: "lite",
    status: "active",
    provider: "toss",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    ...over,
  });
  memory.subscriptions.set(shopId, sub);
  const shop = memory.shops.get(shopId);
  if (shop) memory.shops.set(shopId, { ...shop, plan: sub.plan });
  return sub;
}

/** 카드가 등록된 결제 정보 (빌링키는 테스트 열쇠로 암호화) */
export function seedCardAccount(shopId: string, deps: BillingDeps, over: { seriesId?: string } = {}) {
  const account = billingAccountSchema.parse({
    shopId,
    customerKey: `ck_${shopId}`,
    billingKeyCipher: encryptSecret(BILLING_KEY_PLAIN, deps.encryptionKey!, billingKeyAad(shopId)),
    keyVersion: 1,
    card: { company: "현대", numberTail: "123*", cardType: "신용" },
    seriesId: over.seriesId ?? "seriesAAAAAAAAAAAAAAAAAAAA",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  });
  memory.accounts.set(shopId, account);
  return account;
}
