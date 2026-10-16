import { FEATURE_MATRIX, PLAN_ORDER, PLANS, canUseFeature, modesFor } from "@/config/plans";
import type { PlanId } from "@/lib/types";

/**
 * SNS·플레이스 글 화면의 "쓸 수 있나요?" 판단 (순수 함수).
 *
 * ⚠️ 이것은 화면 안내용이다. 진짜 막는 것은 서버다
 *    (AI API 는 모듈 A 가 canUseFeature 로, 글 저장 API(/api/posts)는 이 모듈이 다시 확인한다).
 */

/** 이 화면들이 쓰는 AI 기능 */
export type ContentFeature = "P4" | "P5" | "P6" | "P7" | "P10";

export interface ContentFeatureInfo {
  feature: ContentFeature;
  /** 탭·카드 이름 */
  label: string;
  /** 한 줄 설명 */
  description: string;
  href: string;
  /** P7 은 주제 추천(suggest) 방식만 이 화면에서 쓴다 */
  mode?: "suggest";
}

export const CONTENT_FEATURES: ContentFeatureInfo[] = [
  {
    feature: "P4",
    label: "인스타그램",
    description: "주제를 고르면 캡션·해시태그·사진 위 문구를 만들어요.",
    href: "/dashboard/content/instagram",
  },
  {
    feature: "P5",
    label: "플레이스",
    description: "네이버 플레이스 소개글·대표 키워드와 소식 글을 만들어요.",
    href: "/dashboard/content/place",
  },
  {
    feature: "P6",
    label: "이벤트 제안",
    description: "숫자는 비워 둔 이벤트 아이디어 3가지를 받아 보세요.",
    href: "/dashboard/content/events",
  },
  {
    feature: "P10",
    label: "리뷰 답글",
    description: "플레이스 리뷰를 붙여 넣으면 답글 초안 2개를 만들어요.",
    href: "/dashboard/content/reviews",
  },
  {
    feature: "P7",
    label: "이번 달 올릴 거리",
    description: "이번 달 주차별로 올리면 좋은 인스타그램 주제를 추천해요.",
    href: "/dashboard/content/monthly",
    mode: "suggest",
  },
];

export function contentFeatureInfo(feature: ContentFeature): ContentFeatureInfo {
  return CONTENT_FEATURES.find((f) => f.feature === feature) as ContentFeatureInfo;
}

export type Actor = "owner" | "manager";

/** 요금제·사람·방식으로 이 기능을 쓸 수 있는지 */
export function planAllows(plan: PlanId, feature: ContentFeature, actor: Actor, mode?: string): boolean {
  if (!canUseFeature(plan, feature, actor)) return false;
  if (!mode) return true;
  const modes = modesFor(plan, feature, actor);
  return modes === null || modes.includes(mode);
}

/** 원장님이 이 기능을 쓰려면 필요한 가장 낮은 요금제 (없으면 null) */
export function minimumPlanFor(feature: ContentFeature, mode?: string): PlanId | null {
  return PLAN_ORDER.find((plan) => planAllows(plan, feature, "owner", mode)) ?? null;
}

export type GateState =
  | { kind: "ready" }
  /** 가게 이름이 비어 있음 → 가게 정보부터 */
  | { kind: "needsShopInfo" }
  /** 요금제에 없는 기능 → 요금제 보기 */
  | { kind: "locked"; minPlanName: string | null }
  /** 결제 전·구독 끝남 → 결제하기 */
  | { kind: "needsPayment" };

export function gateFor(input: {
  plan: PlanId;
  feature: ContentFeature;
  actor: Actor;
  /** 원장님 구독이 살아 있는지 (매니저는 true 로 넘긴다) */
  subscriptionUsable: boolean;
  hasShopName: boolean;
  mode?: string;
}): GateState {
  if (!input.hasShopName) return { kind: "needsShopInfo" };
  if (!planAllows(input.plan, input.feature, input.actor, input.mode)) {
    const min = minimumPlanFor(input.feature, input.mode);
    return { kind: "locked", minPlanName: min ? PLANS[min].name : null };
  }
  if (!input.subscriptionUsable) return { kind: "needsPayment" };
  return { kind: "ready" };
}

/** 기능 표의 "(제안)" 칸인지 (요금제별 차이가 아직 확정이 아님) */
export function isProposal(plan: PlanId, feature: ContentFeature): boolean {
  return FEATURE_MATRIX[plan][feature].proposal;
}
