import "server-only";
import { listGenerations } from "@/lib/db";
import { toSuggestView, type SuggestView } from "../lib/monthlyView";

export interface SavedSuggestion {
  yearMonth: string;
  view: SuggestView;
  createdAt: string;
}

/**
 * 지난번에 받은 "이번 달 올릴 거리"(P7 주제 추천) — 달마다 가장 최근 것.
 * 매니저의 월간 계획(plan 모드)은 매니저만 보는 내부 계획표라서 여기서 보여 주지 않는다.
 */
export async function latestSuggestions(shopId: string, months: string[]): Promise<Record<string, SavedSuggestion>> {
  const generations = await listGenerations(shopId, { promptId: "P7", limit: 20 });
  const out: Record<string, SavedSuggestion> = {};
  for (const g of generations) {
    const params = (g.params ?? {}) as { mode?: unknown; year?: unknown; month?: unknown };
    if (params.mode !== "suggest" || typeof params.year !== "number" || typeof params.month !== "number") continue;
    const yearMonth = `${params.year}-${String(params.month).padStart(2, "0")}`;
    if (!months.includes(yearMonth) || out[yearMonth]) continue;
    const view = toSuggestView(g.output);
    if (view) out[yearMonth] = { yearMonth, view, createdAt: g.createdAt };
  }
  return out;
}
