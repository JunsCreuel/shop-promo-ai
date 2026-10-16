import "server-only";
import type { Shop } from "@/lib/types";
import type { QuotaSummary } from "@/lib/types/api";
import { kstYearMonth } from "@/lib/utils/time";
import { countDailyUncounted, countMonthly } from "./count";
import { buildQuotaSummary } from "./rules";

/**
 * [계약 · 모듈 A] 이 가게의 이번 달 남은 생성 횟수.
 *
 * 대시보드 상단의 "남은 횟수" 자리(DashboardShell)와 GET /api/ai/quota 가 이 함수를 쓴다.
 * - aiUsage 에서 countedToQuota=true 인 문서를 한국 시간 월 단위로 센다 (원장님·매니저 몫 따로)
 * - 한도는 src/config/plans.ts (임시값), 권한은 shops.plan + canUseFeature
 * - 읽기에 실패하면 null (화면은 "준비 중"으로 보여 주고, 대시보드가 깨지지 않게)
 *
 * 주의: 가게 권한 확인은 부르는 쪽이 한다 (requireDashboardShop 이나 assertCanAccessShop 으로 받은 shop 만 넘긴다).
 */
export async function getQuotaSummary(shop: Shop): Promise<QuotaSummary | null> {
  try {
    const [counts, dailyUsed] = await Promise.all([countMonthly(shop.id, kstYearMonth()), countDailyUncounted(shop.id)]);
    return buildQuotaSummary(shop, counts, dailyUsed);
  } catch (err) {
    console.error(`[quota] 남은 횟수를 읽지 못했어요 shop=${shop.id}`, (err as Error).message);
    return null;
  }
}
