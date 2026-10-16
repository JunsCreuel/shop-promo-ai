import "server-only";
import { PLANS } from "@/config/plans";
import { upsertSubscription } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { toPublicSubscription, type PlanId, type PublicSubscription, type SessionUser, type Shop } from "@/lib/types";
import { addDays, formatKoreanDate, kstDate } from "@/lib/utils/time";
import { updateBillingAccount } from "./accountStore";
import { refreshShopPages, withBillingLock } from "./lock";
import { billingLog } from "./log";
import { endOfKstDate } from "./period";

/**
 * 매니저의 수동 활성화 (PG 심사 전·계좌이체로 받은 가게, mvp-spec "PG 심사가 늦어지면").
 *
 * - status "manual", provider "manual", 이용 기간 끝 = periodEnd 날(한국 시간)이 끝날 때.
 * - 자동결제는 하지 않는다 (nextBillingAt 없음). 카드 구독 중이었다면 자동결제가 멈춘다.
 * - 기간이 끝나고 MANUAL_GRACE_DAYS 가 지나면 예약 작업이 해지한다 (cron.ts). 연장하려면 다시 활성화.
 * - 금액은 받지 않는다 (가격은 서버 설정에만. 계좌이체 기록은 매니저 메모 note 에).
 * 부르기 전에 requireApiUser("manager") + assertCanAccessShop 으로 확인해야 한다.
 */

/** 오늘부터 최대 이만큼 뒤까지 기간을 정할 수 있다 (실수 방지) */
export const MANUAL_MAX_DAYS = 400;

export interface ManualActivateInput {
  plan: PlanId;
  /** 이용 마지막 날 "YYYY-MM-DD" (한국 날짜, 그날까지 이용) */
  periodEnd: string;
  /** 매니저 메모 (예: "10월분 계좌이체 확인"). 원장님 화면에는 보여 주지 않는다 */
  note?: string;
}

export async function manualActivate(
  manager: SessionUser,
  shop: Shop,
  input: ManualActivateInput,
  now: Date = new Date(),
): Promise<{ subscription: PublicSubscription; message: string }> {
  if (manager.role !== "manager") throw new HttpError(403, "forbidden", "매니저만 할 수 있어요.");

  const today = kstDate(now);
  if (input.periodEnd < today || input.periodEnd > addDays(today, MANUAL_MAX_DAYS)) {
    throw new HttpError(400, "invalid_request", `이용 마지막 날은 오늘부터 ${MANUAL_MAX_DAYS}일 안에서 골라 주세요.`);
  }

  const result = await withBillingLock(shop.id, now, async () => {
    const subscription = await upsertSubscription(shop.id, {
      plan: input.plan,
      status: "manual",
      provider: "manual",
      currentPeriodEnd: endOfKstDate(input.periodEnd),
      nextBillingAt: null,
      cancelAtPeriodEnd: false,
      canceledAt: null,
      pastDueSince: null,
      ...(input.note !== undefined ? { note: input.note } : {}),
    });
    // 카드 구독에서 예약해 둔 요금제 변경은 의미가 없어진다
    await updateBillingAccount(shop.id, { pendingPlan: null }, now);
    return subscription;
  });
  if (result.busy) throw new HttpError(409, "conflict", "이 가게의 결제를 처리하고 있어요. 잠시 뒤 다시 시도해 주세요.");

  await refreshShopPages(shop.id);
  billingLog("info", "manual.activated", { shopId: shop.id, detail: `${input.plan} ~${input.periodEnd}` });
  return {
    subscription: toPublicSubscription(result.value),
    message: `${PLANS[input.plan].name} 요금제를 ${formatKoreanDate(input.periodEnd)}까지 켰어요.`,
  };
}
