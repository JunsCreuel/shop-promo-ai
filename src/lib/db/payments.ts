import "server-only";
import { paymentSchema, type Payment } from "@/lib/types";
import { paymentsCol } from "./collections";
import { parseWith } from "./parse";

/** payments/{id} 저장소. 결제 결과는 서버가 PG 에 다시 조회해 확인한 뒤에만 기록한다. */

function toPayment(id: string, data: unknown): Payment {
  return parseWith(paymentSchema, { ...(data as object), id }, `payments/${id}`);
}

export async function listPaymentsByShop(
  shopId: string,
  options: { limit?: number } = {},
): Promise<Payment[]> {
  const snap = await paymentsCol()
    .where("shopId", "==", shopId)
    .orderBy("createdAt", "desc")
    .limit(options.limit ?? 24)
    .get();
  return snap.docs.map((d) => toPayment(d.id, d.data()));
}
