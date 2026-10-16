import "server-only";
import { listAiUsage } from "@/lib/db";
import type { AiUsage, FeatureId, PromptId } from "@/lib/types";
import { featureOfPrompt } from "@/lib/types";
import { kstDate, kstDayRange, kstMonthRange, kstYearMonth } from "@/lib/utils/time";

/**
 * 생성 횟수 세기 (engine-prompts.md "셈 규칙", "aiUsage 기록").
 * - 월 횟수: aiUsage 에서 countedToQuota=true 인 문서를 한국 시간 월 단위로 센다. 원장님·매니저 몫은 따로 (triggeredBy)
 * - 하루 한도: 횟수에 넣지 않는 실패·자동 재생성(countedToQuota=false)을 한국 시간 하루 단위로 센다.
 *   P9 공개 전 검사와 P3-1 은 이 한도에 넣지 않는다.
 */

export type QuotaActor = "owner" | "manager";

/** 하루 한도에 넣지 않는 작업 */
export const UNCAPPED_PROMPTS: ReadonlySet<PromptId> = new Set<PromptId>(["P9", "P3-1"]);

export interface MonthlyCounts {
  yearMonth: string;
  owner: Partial<Record<FeatureId, number>>;
  manager: Partial<Record<FeatureId, number>>;
}

/** 이미 읽은 aiUsage 목록을 기능·사람별로 센다 (순수 함수, 테스트용으로 따로 둠) */
export function tallyCounted(usages: Array<Pick<AiUsage, "promptId" | "triggeredBy" | "countedToQuota">>, yearMonth: string): MonthlyCounts {
  const counts: MonthlyCounts = { yearMonth, owner: {}, manager: {} };
  for (const u of usages) {
    if (!u.countedToQuota) continue;
    if (u.triggeredBy !== "owner" && u.triggeredBy !== "manager") continue;
    const feature = featureOfPrompt(u.promptId);
    const pool = counts[u.triggeredBy];
    pool[feature] = (pool[feature] ?? 0) + 1;
  }
  return counts;
}

/** 이번 달(한국 시간) 횟수 */
export async function countMonthly(shopId: string, yearMonth: string = kstYearMonth()): Promise<MonthlyCounts> {
  const { start, end } = kstMonthRange(yearMonth);
  const usages = await listAiUsage({ shopId, start, end, countedToQuota: true });
  return tallyCounted(usages, yearMonth);
}

/** 오늘(한국 시간) 쓴 "횟수에 넣지 않는 실패·자동 재생성" 수 */
export function tallyDailyUncounted(usages: Array<Pick<AiUsage, "promptId" | "countedToQuota">>): number {
  return usages.filter((u) => !u.countedToQuota && !UNCAPPED_PROMPTS.has(u.promptId)).length;
}

export async function countDailyUncounted(shopId: string, today: string = kstDate()): Promise<number> {
  const { start, end } = kstDayRange(today);
  const usages = await listAiUsage({ shopId, start, end, countedToQuota: false });
  return tallyDailyUncounted(usages);
}
