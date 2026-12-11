/** 사장님 앱 홍보 달력 (이번 달 PROMO 매니저 제안). clients/{id}/plans/{YYYY-MM} = { items, at } */
export const PLAN_KINDS = ["포스터", "인스타 게시물", "네이버 플레이스 소식", "메뉴판"] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];
export type PlanStatus = "suggested" | "approved" | "skipped";
export type PlanItem = {
  id: string;
  when: string;
  kind: PlanKind;
  title: string;
  why: string;
  status: PlanStatus;
};
export type Plan = { month: string; items: PlanItem[]; at: string };

export const PLAN_MAX_ITEMS = 4;
export const PLAN_ID = /^p[0-9]$/;

/** 한국 시간 기준 "2026-12" */
export function monthKey(now: Date): string {
  const k = new Date(now.getTime() + 9 * 3600_000);
  return `${k.getUTCFullYear()}-${String(k.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** 글 AI 가 준 줄을 다듬는다: 빈 칸 · 모르는 종류 · 너무 긴 글은 버리고 4개까지 */
export function cleanPlan(raw: unknown): PlanItem[] {
  const rows = Array.isArray(raw) ? raw : [];
  return rows
    .flatMap((r) => {
      const o = (r ?? {}) as Record<string, unknown>;
      const when = String(o.when ?? "")
        .trim()
        .slice(0, 20);
      const kind = PLAN_KINDS.find((k) => k === o.kind);
      const title = String(o.title ?? "").trim();
      const why = String(o.why ?? "").trim();
      if (!when || !kind || !title || title.length > 30 || why.length > 80) return [];
      if (/\bAI\b|인공지능/i.test(title + why)) return [];
      return [{ when, kind, title, why }];
    })
    .slice(0, PLAN_MAX_ITEMS)
    .map((x, i) => ({ id: `p${i}`, ...x, status: "suggested" as const }));
}
