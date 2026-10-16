import "server-only";
import { subscriptionSchema, type Subscription, type SubscriptionInput } from "@/lib/types";
import { db } from "@/lib/firebase/admin";
import { nowIso } from "@/lib/utils/time";
import { shopDoc, subscriptionsCol } from "./collections";
import { parseWith, withoutUndefined } from "./parse";

/**
 * subscriptions/{shopId} 저장소.
 * 요금제(plan)를 바꾸면 shops/{shopId}.plan 도 같이 바꾼다 (한 트랜잭션).
 * 화면에 보낼 때는 types/subscription.ts 의 toPublicSubscription() 을 거친다 (결제 키 제외).
 */

function toSubscription(shopId: string, data: unknown): Subscription {
  return parseWith(subscriptionSchema, { ...(data as object), shopId }, `subscriptions/${shopId}`);
}

export async function getSubscription(shopId: string): Promise<Subscription | null> {
  const snap = await subscriptionsCol().doc(shopId).get();
  return snap.exists ? toSubscription(shopId, snap.data()) : null;
}

/**
 * 구독을 만들거나 고친다. 처음 만들 때는 plan 과 status 가 꼭 있어야 한다.
 * plan 이 바뀌면 가게 문서의 plan 도 같이 바꾼다.
 */
export async function upsertSubscription(
  shopId: string,
  patch: Partial<Omit<SubscriptionInput, "shopId" | "createdAt" | "updatedAt">>,
): Promise<Subscription> {
  const ref = subscriptionsCol().doc(shopId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const now = nowIso();
    const current = snap.exists ? snap.data() : { createdAt: now };
    const merged = toSubscription(shopId, { ...current, ...withoutUndefined(patch), updatedAt: now });
    tx.set(ref, merged);
    tx.update(shopDoc(shopId), { plan: merged.plan, updatedAt: now });
    return merged;
  });
}

export async function listSubscriptions(): Promise<Subscription[]> {
  const snap = await subscriptionsCol().get();
  return snap.docs.map((d) => toSubscription(d.id, d.data()));
}

/** 결제일이 된 구독 (매일 도는 정기결제 작업용). */
export async function listSubscriptionsDue(untilIso: string): Promise<Subscription[]> {
  const snap = await subscriptionsCol()
    .where("status", "in", ["active", "past_due"])
    .where("nextBillingAt", "<=", untilIso)
    .get();
  return snap.docs.map((d) => toSubscription(d.id, d.data()));
}
