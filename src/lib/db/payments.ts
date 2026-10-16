import "server-only";
import { paymentSchema, type NewPaymentInput, type Payment } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { paymentsCol } from "./collections";
import { omitKeys, parseWith, withoutUndefined } from "./parse";
import { db } from "@/lib/firebase/admin";

/** payments/{id} 저장소. 결제 결과는 서버가 PG 에 다시 조회해 확인한 뒤에만 기록한다. */

function toPayment(id: string, data: unknown): Payment {
  return parseWith(paymentSchema, { ...(data as object), id }, `payments/${id}`);
}

export async function createPayment(input: NewPaymentInput): Promise<Payment> {
  const ref = paymentsCol().doc();
  const now = nowIso();
  const payment = toPayment(ref.id, { ...input, createdAt: now, updatedAt: now });
  await ref.set(omitKeys(payment, ["id"]));
  return payment;
}

export async function getPayment(paymentId: string): Promise<Payment | null> {
  const snap = await paymentsCol().doc(paymentId).get();
  return snap.exists ? toPayment(snap.id, snap.data()) : null;
}

export async function getPaymentByOrderId(orderId: string): Promise<Payment | null> {
  const snap = await paymentsCol().where("orderId", "==", orderId).limit(1).get();
  const doc = snap.docs[0];
  return doc ? toPayment(doc.id, doc.data()) : null;
}

export async function listPaymentsByShop(shopId: string, options: { limit?: number } = {}): Promise<Payment[]> {
  const snap = await paymentsCol()
    .where("shopId", "==", shopId)
    .orderBy("createdAt", "desc")
    .limit(options.limit ?? 24)
    .get();
  return snap.docs.map((d) => toPayment(d.id, d.data()));
}

export async function updatePayment(
  paymentId: string,
  patch: Partial<Omit<NewPaymentInput, "shopId" | "orderId">>,
): Promise<Payment> {
  const ref = paymentsCol().doc(paymentId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error(`[db] 결제 기록을 찾을 수 없어요: ${paymentId}`);
    const current = toPayment(snap.id, snap.data());
    const merged = toPayment(paymentId, { ...current, ...withoutUndefined(patch), updatedAt: nowIso() });
    tx.set(ref, omitKeys(merged, ["id"]));
    return merged;
  });
}
