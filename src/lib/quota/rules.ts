import {
  canUseFeature,
  DAILY_UNCOUNTED_RETRY_CAP,
  FEATURES,
  modesFor,
  monthlyQuotaFor,
  PLAN_ORDER,
  PLANS,
  QUOTA_FEATURE_IDS,
  QUOTAS_ARE_PLACEHOLDERS,
  type QuotaFeatureId,
} from "@/config/plans";
import type { QuotaRemaining } from "@/lib/ai/types";
import type { QuotaItem, QuotaSummary } from "@/lib/types/api";
import type { FeatureId, PlanId } from "@/lib/types";
import { withJosa } from "@/lib/checks/text";
import type { MonthlyCounts, QuotaActor } from "./count";

/**
 * 요금제 권한·횟수 규칙 (순수 함수). 요금제 표·한도는 src/config/plans.ts 의 것을 그대로 쓴다
 * (여기서 따로 요금제 개념을 만들지 않는다).
 * - 권한: shops.plan + canUseFeature(plan, feature, actor)
 * - 방식: modesFor(plan, feature, actor) (예: 스탠다드 P7 은 suggest 만)
 * - 한도: monthlyQuotaFor(plan, feature, actor) — 임시값
 */

export function isQuotaFeature(feature: FeatureId): feature is QuotaFeatureId {
  return (QUOTA_FEATURE_IDS as FeatureId[]).includes(feature);
}

/** 원장님이 이 기능을 쓸 수 있는 가장 낮은 요금제 (업그레이드 안내용) */
export function lowestPlanFor(feature: FeatureId, actor: QuotaActor = "owner"): PlanId | null {
  return PLAN_ORDER.find((plan) => canUseFeature(plan, feature, actor)) ?? null;
}

/** 쓸 수 없을 때 원장님께 보여 줄 말 (요금제 안내 포함) */
export function planDeniedMessage(plan: PlanId, feature: FeatureId, actor: QuotaActor): string {
  const name = withJosa(FEATURES[feature].name, "은", "는");
  if (actor === "manager") return "매니저 대행은 프리미엄 가게에서만 할 수 있어요.";
  const lowest = lowestPlanFor(feature, "owner");
  if (!lowest) {
    if (canUseFeature(plan, feature, "manager")) return `${name} 담당 매니저가 만들어 드려요.`;
    return `${name} 지금 요금제에서 쓸 수 없어요.`;
  }
  return `${name} ${PLANS[lowest].name} 요금제부터 쓸 수 있어요. 요금제를 바꾸면 바로 쓸 수 있어요.`;
}

/** 방식(mode)이 막혔을 때 (P7) */
export function modeDeniedMessage(plan: PlanId, feature: FeatureId, actor: QuotaActor, mode: string): string {
  const allowed = modesFor(plan, feature, actor) ?? [];
  if (feature === "P7" && allowed.includes("suggest") && mode === "plan") {
    return actor === "owner" && canUseFeature(plan, "P7", "manager")
      ? "월간 계획은 담당 매니저가 만들어요. 원장님은 '이번 달 올릴 거리 추천'을 쓸 수 있어요."
      : `${PLANS[plan].name} 요금제에서는 '이번 달 올릴 거리 추천'만 쓸 수 있어요.`;
  }
  return "이 방식은 지금 요금제에서 쓸 수 없어요.";
}

/** 한 기능·한 사람의 남은 횟수 */
export function remainingFor(plan: PlanId, feature: QuotaFeatureId, actor: QuotaActor, counts: MonthlyCounts): QuotaRemaining {
  const limit = canUseFeature(plan, feature, actor) ? monthlyQuotaFor(plan, feature, actor) : 0;
  const used = counts[actor][feature] ?? 0;
  return {
    feature,
    actor,
    limit,
    used,
    remaining: Math.max(0, limit - used),
    yearMonth: counts.yearMonth,
    placeholder: QUOTAS_ARE_PLACEHOLDERS,
  };
}

/** 대시보드·GET /api/ai/quota 의 남은 횟수 요약 */
export function buildQuotaSummary(shop: { id: string; plan: PlanId }, counts: MonthlyCounts, dailyUsed: number): QuotaSummary {
  const item = (feature: QuotaFeatureId, actor: QuotaActor): QuotaItem => ({
    ...remainingFor(shop.plan, feature, actor, counts),
    label: FEATURES[feature].name,
    enabled: canUseFeature(shop.plan, feature, actor),
  });
  const managerPool = QUOTA_FEATURE_IDS.some((f) => canUseFeature(shop.plan, f, "manager"));
  return {
    shopId: shop.id,
    plan: shop.plan,
    yearMonth: counts.yearMonth,
    placeholder: QUOTAS_ARE_PLACEHOLDERS,
    owner: QUOTA_FEATURE_IDS.map((f) => item(f, "owner")),
    manager: managerPool ? QUOTA_FEATURE_IDS.map((f) => item(f, "manager")) : [],
    dailyRetry: { used: dailyUsed, cap: DAILY_UNCOUNTED_RETRY_CAP },
  };
}
