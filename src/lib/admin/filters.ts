import type { PlanId } from "@/lib/types";
import { addDays } from "@/lib/utils/time";
import type { SubscriptionFilterValue } from "./labels";
import type { AdminShopRow } from "./types";

/**
 * 가게 목록 찾기·거르기·줄 세우기 (순수 함수, 화면에서 씀).
 */

export interface ShopListFilters {
  /** 가게 이름·주소·원장님 이름·이메일 */
  q: string;
  plan: PlanId | "all";
  subscription: SubscriptionFilterValue | "all";
  published: "all" | "published" | "draft";
  /** due = 다음 방문이 7일 안이거나 지났음 */
  visit: "all" | "due";
  /** 확인이 필요한 가게만 (결제 확인 필요, 공개 전 검사 막힘·실패, 한도 다 씀) */
  attentionOnly: boolean;
  sort: "recent" | "nextVisit" | "cost" | "name";
}

export const DEFAULT_SHOP_FILTERS: ShopListFilters = {
  q: "",
  plan: "all",
  subscription: "all",
  published: "all",
  visit: "all",
  attentionOnly: false,
  sort: "recent",
};

/** 방문 예정이 이 날 수 안이면 "곧 방문" */
export const VISIT_DUE_DAYS = 7;

export function isVisitDue(row: Pick<AdminShopRow, "nextVisitAt">, today: string): boolean {
  return row.nextVisitAt !== null && row.nextVisitAt <= addDays(today, VISIT_DUE_DAYS);
}

/** 매니저가 먼저 봐야 하는 이유들 (화면 표시용 짧은 말) */
export function attentionReasons(row: AdminShopRow): string[] {
  const reasons: string[] = [];
  if (row.subscriptionStatus === "past_due") reasons.push("결제 확인 필요");
  if (row.landingP9 === "block") reasons.push("공개 전 검사 막힘");
  if (row.landingP9 === "failed" || (row.usage?.p9Failures ?? 0) > 0) reasons.push("공개 전 검사 실패");
  if ((row.usage?.exhaustedFeatures ?? 0) > 0) reasons.push("생성 횟수 다 씀");
  return reasons;
}

function matchesQuery(row: AdminShopRow, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [row.name, row.slug ?? "", row.ownerName, row.ownerEmail].some((v) => v.toLowerCase().includes(needle));
}

export function filterShopRows(rows: AdminShopRow[], f: ShopListFilters, today: string): AdminShopRow[] {
  const filtered = rows.filter((row) => {
    if (!matchesQuery(row, f.q)) return false;
    if (f.plan !== "all" && row.plan !== f.plan) return false;
    if (f.subscription !== "all" && (row.subscriptionStatus ?? "none") !== f.subscription) return false;
    if (f.published !== "all" && row.status !== f.published) return false;
    if (f.visit === "due" && !isVisitDue(row, today)) return false;
    if (f.attentionOnly && attentionReasons(row).length === 0) return false;
    return true;
  });
  return sortShopRows(filtered, f.sort);
}

export function sortShopRows(rows: AdminShopRow[], sort: ShopListFilters["sort"]): AdminShopRow[] {
  const copy = [...rows];
  switch (sort) {
    case "nextVisit":
      // 방문 예정이 있는 가게 먼저, 빠른 날부터
      return copy.sort((a, b) => (a.nextVisitAt ?? "9999-12-31").localeCompare(b.nextVisitAt ?? "9999-12-31"));
    case "cost":
      return copy.sort((a, b) => (b.usage?.costUsd ?? 0) - (a.usage?.costUsd ?? 0));
    case "name":
      return copy.sort((a, b) => (a.name || "~").localeCompare(b.name || "~", "ko"));
    case "recent":
    default:
      return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}
