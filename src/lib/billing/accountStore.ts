import "server-only";
import { db } from "@/lib/firebase/admin";
import { parseWith, withoutUndefined } from "@/lib/db/parse";
import { billingAccountSchema, type BillingAccount, type BillingAccountPatch } from "./account";
import { newCustomerKey, newLockToken } from "./ids";
import { LOCK_TTL_SECONDS } from "./policy";

/**
 * billingAccounts/{shopId} 저장소 (서버 전용).
 *
 * ⚠️ 이 컬렉션은 아직 src/lib/db 에 없어서 결제 모듈 안에 둔다 (CONTRACT_REQUEST: src/lib/db/billingAccounts.ts 로 옮기기).
 * firestore.rules 가 브라우저의 모든 읽기·쓰기를 막으므로 서버(Admin SDK)만 읽고 쓴다.
 */

export const BILLING_ACCOUNTS_COLLECTION = "billingAccounts";

const accountsCol = () => db.collection(BILLING_ACCOUNTS_COLLECTION);

function toAccount(shopId: string, data: unknown): BillingAccount {
  return parseWith(billingAccountSchema, { ...(data as object), shopId }, `${BILLING_ACCOUNTS_COLLECTION}/${shopId}`);
}

function freshAccount(shopId: string, nowIso: string): BillingAccount {
  return billingAccountSchema.parse({ shopId, customerKey: newCustomerKey(), createdAt: nowIso, updatedAt: nowIso });
}

export async function getBillingAccount(shopId: string): Promise<BillingAccount | null> {
  const snap = await accountsCol().doc(shopId).get();
  return snap.exists ? toAccount(shopId, snap.data()) : null;
}

/** 없으면 무작위 customerKey 로 만든다 (트랜잭션: 두 번 불러도 키가 하나만 생김) */
export async function ensureBillingAccount(shopId: string, now: Date = new Date()): Promise<BillingAccount> {
  const ref = accountsCol().doc(shopId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) return toAccount(shopId, snap.data());
    const account = freshAccount(shopId, now.toISOString());
    tx.set(ref, account);
    return account;
  });
}

/** 지금 문서 + 바꿀 값 → 전체 스키마로 검사한 뒤 저장 (없으면 만든다) */
export async function updateBillingAccount(
  shopId: string,
  patch: BillingAccountPatch,
  now: Date = new Date(),
): Promise<BillingAccount> {
  const ref = accountsCol().doc(shopId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const nowIso = now.toISOString();
    const current = snap.exists ? toAccount(shopId, snap.data()) : freshAccount(shopId, nowIso);
    const merged = toAccount(shopId, { ...current, ...withoutUndefined(patch), shopId, updatedAt: nowIso });
    tx.set(ref, merged);
    return merged;
  });
}

/**
 * 이 가게의 결제 잠금을 잡는다. 다른 처리가 잡고 있으면 null.
 * 잠금은 LOCK_TTL_SECONDS 가 지나면 저절로 풀린 것으로 본다 (서버가 중간에 멈춘 경우).
 */
export async function acquireBillingLock(shopId: string, now: Date = new Date()): Promise<string | null> {
  const ref = accountsCol().doc(shopId);
  const token = newLockToken();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const nowIso = now.toISOString();
    const current = snap.exists ? toAccount(shopId, snap.data()) : freshAccount(shopId, nowIso);
    const held = current.lock && now.getTime() - new Date(current.lock.at).getTime() < LOCK_TTL_SECONDS * 1000;
    if (held) return null;
    tx.set(ref, { ...current, lock: { token, at: nowIso }, updatedAt: nowIso });
    return token;
  });
}

/** 내가 잡은 잠금만 푼다 */
export async function releaseBillingLock(shopId: string, token: string): Promise<void> {
  const ref = accountsCol().doc(shopId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const current = toAccount(shopId, snap.data());
    if (current.lock?.token !== token) return;
    tx.set(ref, { ...current, lock: null });
  });
}
