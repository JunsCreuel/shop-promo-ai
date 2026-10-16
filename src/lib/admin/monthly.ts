import "server-only";
import { getGeneration, getMonthly } from "@/lib/db";
import type { AdminMonthlyView } from "./types";
import { toMonthlyView } from "./monthlyHelpers";

/** 월간 계획·리포트 읽기 (서버 전용). 가게 권한·요금제 확인은 부르는 쪽이 먼저 한다. */

async function warningsOf(shopId: string, generationId: string | null): Promise<string[]> {
  if (!generationId) return [];
  try {
    return (await getGeneration(shopId, generationId))?.warnings ?? [];
  } catch {
    return [];
  }
}

export async function loadMonthlyView(shopId: string, yearMonth: string): Promise<AdminMonthlyView> {
  const monthly = await getMonthly(shopId, yearMonth);
  const [plan, report] = await Promise.all([
    warningsOf(shopId, monthly?.planGenerationId ?? null),
    warningsOf(shopId, monthly?.reportGenerationId ?? null),
  ]);
  return toMonthlyView(yearMonth, monthly, { plan, report });
}
