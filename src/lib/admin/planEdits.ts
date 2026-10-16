import type { P7Output } from "@/lib/ai/types";
import type { PlanEdits } from "./schemas";

/**
 * 매니저가 고친 월간 계획(P7) 글을 저장된 계획에 합친다 (순수 함수).
 *
 * - 날짜·주제·형식·담당·연결된 메뉴/이벤트/사진·공지 원문은 저장된 계획 그대로 둔다.
 *   (화면에서 보낸 값으로 바꾸지 않는다 → 계획의 "모양"은 AI 생성 + 서버 검사를 통과한 그대로)
 * - 바꾸는 것: 목표, 주차 주제, 항목 설명(detail 등), 목록형 칸(원장님께 부탁할 것 등)은 더하고 빼기도 가능.
 * - 주차 수나 항목 수가 저장된 계획과 다르면 { ok: false } (다른 화면에서 다시 만든 경우 등)
 */
export function applyPlanEdits(
  stored: P7Output,
  edits: PlanEdits,
): { ok: true; plan: P7Output } | { ok: false; message: string } {
  const mismatch = { ok: false as const, message: "계획이 그 사이 바뀌었어요. 새로고침한 뒤 다시 고쳐 주세요." };
  if (edits.weeks.length !== stored.weeks.length) return mismatch;

  const weeks: P7Output["weeks"] = [];
  for (const [i, week] of stored.weeks.entries()) {
    const edit = edits.weeks[i];
    if (
      edit.instagramPosts.length !== week.instagramPosts.length ||
      edit.banners.length !== week.banners.length ||
      edit.placeNews.length !== week.placeNews.length
    ) {
      return mismatch;
    }
    weeks.push({
      ...week,
      theme: edit.theme,
      instagramPosts: week.instagramPosts.map((post, j) => ({
        ...post,
        detail: edit.instagramPosts[j].detail,
        photoNeeded: edit.instagramPosts[j].photoNeeded,
      })),
      banners: week.banners.map((banner, j) => ({
        ...banner,
        reason: edit.banners[j].reason,
        detail: edit.banners[j].detail,
      })),
      placeNews: week.placeNews.map((news, j) => ({ ...news, detail: edit.placeNews[j].detail })),
    });
  }

  return {
    ok: true,
    plan: {
      monthGoal: { goal: edits.monthGoal.goal, reason: edits.monthGoal.reason },
      setupTasks: edits.setupTasks,
      weeks,
      ownerAsks: edits.ownerAsks,
      checkMetrics: edits.checkMetrics,
      nextVisitChecks: edits.nextVisitChecks,
    },
  };
}

/** 저장된 계획 → 고치기 화면의 처음 값 */
export function planToEdits(plan: P7Output): PlanEdits {
  return {
    monthGoal: { ...plan.monthGoal },
    weeks: plan.weeks.map((w) => ({
      theme: w.theme,
      instagramPosts: w.instagramPosts.map((p) => ({ detail: p.detail, photoNeeded: p.photoNeeded })),
      banners: w.banners.map((b) => ({ reason: b.reason, detail: b.detail })),
      placeNews: w.placeNews.map((n) => ({ detail: n.detail })),
    })),
    setupTasks: [...plan.setupTasks],
    ownerAsks: [...plan.ownerAsks],
    checkMetrics: [...plan.checkMetrics],
    nextVisitChecks: [...plan.nextVisitChecks],
  };
}
