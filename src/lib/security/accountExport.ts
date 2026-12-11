import "server-only";
import {
  getBannersContent,
  getLandingContent,
  getShopByOwnerUid,
  getSubscription,
  listGenerations,
  listMonthly,
  listPaymentsByShop,
  listPosts,
  listVisitsByShop,
} from "@/lib/db";
import { toPublicSubscription, type SessionUser } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { getConsents } from "./consentStore";

/**
 * "내 데이터 내려받기" — 로그인한 사람 본인의 데이터만 JSON 으로 모은다 (개인정보 열람권).
 *
 * 넣지 않는 것 (본인 것이 아니거나 서버 전용):
 * - 결제 키(billingKeyRef, customerKey), PG 결제 번호(pgPaymentId)
 * - 매니저 메모(managerMemo), 방문 기록의 매니저 자유 메모(notes)와 매니저 uid
 * - AI 사용 기록(aiUsage: 비용·운영 기록)
 * 비밀번호는 우리가 갖고 있지 않으므로 들어갈 수 없다.
 */
export async function buildAccountExport(user: SessionUser) {
  const consents = await getConsents(user.uid);
  const base = {
    exportedAt: nowIso(),
    account: {
      uid: user.uid,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
      createdAt: user.createdAt,
    },
    consents,
  };
  if (user.role !== "owner") return { ...base, shop: null };

  const shop = await getShopByOwnerUid(user.uid);
  if (!shop) return { ...base, shop: null };

  const [landing, banners, generations, posts, monthly, visits, subscription, payments] =
    await Promise.all([
      getLandingContent(shop.id),
      getBannersContent(shop.id),
      listGenerations(shop.id, { limit: 500 }),
      listPosts(shop.id, { limit: 500 }),
      listMonthly(shop.id, { limit: 120 }),
      listVisitsByShop(shop.id, { limit: 500 }),
      getSubscription(shop.id),
      listPaymentsByShop(shop.id, { limit: 500 }),
    ]);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { managerMemo, ...shopForOwner } = shop;

  return {
    ...base,
    shop: shopForOwner,
    landing,
    banners,
    generations,
    posts,
    monthly,
    visits: visits.map((v) => ({
      id: v.id,
      date: v.date,
      visitNotes: v.visitNotes,
      todo: v.todo,
      nextVisitAt: v.nextVisitAt,
      createdAt: v.createdAt,
    })),
    subscription: subscription ? toPublicSubscription(subscription) : null,
    payments: payments.map((p) => ({
      id: p.id,
      plan: p.plan,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      method: p.method,
      orderId: p.orderId,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
  };
}
