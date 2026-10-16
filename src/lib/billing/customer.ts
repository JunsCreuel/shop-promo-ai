import "server-only";
import { PLANS } from "@/config/plans";
import { SITE } from "@/config/site";
import { getShop, getUser } from "@/lib/db";
import type { PlanId } from "@/lib/types";
import type { ChargeCustomer } from "./charge";

/** 토스 결제 내역 이메일·상점관리자에 보이는 상품 이름 (최대 100자) */
export function orderNameFor(plan: PlanId): string {
  return `${SITE.name} ${PLANS[plan].name} 요금제 1개월`.slice(0, 100);
}

/** 결제 받는 원장님 정보 (토스 결제 내역 이메일용). 이메일이 없으면 빈 값 */
export async function chargeCustomerFor(shopId: string): Promise<ChargeCustomer> {
  const shop = await getShop(shopId);
  if (!shop) return {};
  const owner = await getUser(shop.ownerUid);
  if (!owner) return {};
  return { email: owner.email || undefined, name: owner.name || undefined };
}
