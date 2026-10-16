import "server-only";
import {
  getLandingContent,
  listAiUsage,
  listRecentVisits,
  listShops,
  listSubscriptions,
  listUsersByRole,
} from "@/lib/db";
import type { LandingContent } from "@/lib/types";
import { kstMonthRange, kstYearMonth } from "@/lib/utils/time";
import { buildShopRow, latestVisitByShop, summarizeUsage } from "./rows";
import type { AdminShopRow, AdminUsageSummary } from "./types";

/**
 * /admin 가게 목록에 쓸 값 (서버 전용). 부르기 전에 매니저인지 확인한다 (requireManager).
 *
 * 가게마다 이번 달 aiUsage 와 랜딩 검사 상태를 읽는다 (첫 버전은 가게가 적어서 충분).
 * 한 가게를 읽다 실패해도 목록 전체가 깨지지 않게 그 칸만 비운다.
 */
export async function loadAdminShopRows(now: Date = new Date()): Promise<AdminShopRow[]> {
  const yearMonth = kstYearMonth(now);
  const { start, end } = kstMonthRange(yearMonth);

  const [shops, subscriptions, visits, owners] = await Promise.all([
    listShops({ limit: 500 }),
    listSubscriptions(),
    listRecentVisits({ limit: 1000 }),
    listUsersByRole("owner"),
  ]);
  const subByShop = new Map(subscriptions.map((s) => [s.shopId, s]));
  const ownerByUid = new Map(owners.map((u) => [u.uid, u]));
  const visitByShop = latestVisitByShop(visits);

  return Promise.all(
    shops.map(async (shop) => {
      const [usage, landing] = await Promise.all([
        listAiUsage({ shopId: shop.id, start, end })
          .then((list): AdminUsageSummary => summarizeUsage(shop, list, yearMonth))
          .catch((err: Error) => {
            console.error(`[admin] aiUsage 를 읽지 못했어요 shop=${shop.id}`, err.message);
            return null;
          }),
        getLandingContent(shop.id).catch((err: Error): LandingContent | null => {
          console.error(`[admin] 랜딩 문구 상태를 읽지 못했어요 shop=${shop.id}`, err.message);
          return null;
        }),
      ]);
      return buildShopRow({
        shop,
        subscription: subByShop.get(shop.id) ?? null,
        owner: ownerByUid.get(shop.ownerUid) ?? null,
        latestVisit: visitByShop.get(shop.id) ?? null,
        usage,
        landing,
      });
    }),
  );
}
