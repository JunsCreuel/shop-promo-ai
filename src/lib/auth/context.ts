import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getShop, getShopByOwnerUid } from "@/lib/db/shops";
import { getSubscription } from "@/lib/db/subscriptions";
import { toPublicSubscription, type PublicSubscription, type SessionUser, type Shop } from "@/lib/types";
import { ACTING_SHOP_COOKIE_NAME, LOGIN_PATH } from "./constants";
import { canEditShop } from "./roles";
import { getSessionUser } from "./session";

/**
 * 대시보드(/dashboard/**) 화면이 쓰는 "지금 다루는 가게" 정보.
 *
 * - 원장님: 자기 가게
 * - 매니저: 관리자 화면에서 "대신 수정하기"를 눌러 고른 가게 (acting_shop 쿠키)
 *   단, 대신 수정이 되는 요금제(프리미엄)일 때만. 그 사이 요금제가 바뀌었으면 가게 없음 → 관리자 화면으로.
 *   → 사장님과 매니저가 같은 편집 화면을 쓰고, 권한만 다르다 (mvp-spec 핵심 원칙)
 */
export interface DashboardContext {
  user: SessionUser;
  /** 아직 가게를 만들지 않았으면 null */
  shop: Shop | null;
  /** 화면에 보내도 되는 구독 정보 (결제 키 제외). 결제 전이면 null */
  subscription: PublicSubscription | null;
  /** owner = 원장님 본인, manager = 매니저가 대신 보는 중 */
  actingAs: "owner" | "manager";
}

export const getDashboardContext = cache(async (): Promise<DashboardContext | null> => {
  const user = await getSessionUser();
  if (!user) return null;

  let shop: Shop | null = null;
  if (user.role === "manager") {
    const actingShopId = (await cookies()).get(ACTING_SHOP_COOKIE_NAME)?.value;
    const actingShop = actingShopId ? await getShop(actingShopId) : null;
    shop = actingShop && canEditShop(user, actingShop) ? actingShop : null;
  } else {
    shop = await getShopByOwnerUid(user.uid);
  }

  const subscription = shop ? await getSubscription(shop.id) : null;
  return {
    user,
    shop,
    subscription: subscription ? toPublicSubscription(subscription) : null,
    actingAs: user.role,
  };
});

/** 대시보드 화면용: 로그인 확인. 가게는 없을 수 있다 (가게 만들기 화면). */
export async function requireDashboardContext(): Promise<DashboardContext> {
  const ctx = await getDashboardContext();
  if (!ctx) redirect(LOGIN_PATH);
  if (ctx.user.role === "manager" && !ctx.shop) redirect("/admin");
  return ctx;
}

/** 대시보드 화면용: 가게까지 꼭 있어야 하는 화면. 가게가 없으면 가게 만들기로 보낸다. */
export async function requireDashboardShop(): Promise<DashboardContext & { shop: Shop }> {
  const ctx = await requireDashboardContext();
  if (!ctx.shop) redirect("/dashboard/shop");
  return { ...ctx, shop: ctx.shop };
}
