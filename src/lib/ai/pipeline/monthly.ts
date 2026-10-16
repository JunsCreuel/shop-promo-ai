import "server-only";
import type { CheckShopContext } from "@/lib/checks/copy";
import { evaluateMonthlyPlan } from "@/lib/checks/tasks/plan";
import { evaluateMonthlyReport } from "@/lib/checks/tasks/report";
import type { VisitNotes } from "@/lib/types";
import type { AiRun } from "../runtime/run";
import { TAG_LIMITS } from "../sanitize";
import type { P7Output, P7Params, P8DoneSummary, P8Output, P8Params, PromptShopData } from "../types";
import { runWholeTask, type PipelineResult } from "./common";

/** P7 월간 콘텐츠 계획, P8 월간 리포트 */

export interface MonthlyPlanTaskInput {
  /** 이번 달과 겹치지 않는 이벤트를 뺀 가게 데이터 */
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  params: P7Params;
  /** plan 모드의 방문 메모 (suggest 는 null → "(없음)") */
  visitNotes: VisitNotes | null;
  lastMonthNotes: string;
}

export function runMonthlyPlan(run: AiRun, input: MonthlyPlanTaskInput): Promise<PipelineResult<P7Output>> {
  return runWholeTask<P7Output, P7Output>(run, {
    promptId: "P7",
    params: input.params,
    checkCtx: input.checkCtx,
    vars: (repairs) => ({
      shop_data: { kind: "json", value: input.shopData, emptyAsNone: false },
      params: { kind: "json", value: input.params, emptyAsNone: false },
      visit_notes: input.visitNotes ? { kind: "json", value: input.visitNotes } : null,
      last_month_notes: { kind: "text", value: input.lastMonthNotes, maxChars: TAG_LIMITS.lastMonthNotes },
      repair_reasons: { kind: "json", value: repairs },
    }),
    evaluate: (output) =>
      evaluateMonthlyPlan(output, input.params, { data: input.shopData, visitNotes: input.visitNotes, lastMonthNotes: input.lastMonthNotes }),
  });
}

export interface MonthlyReportTaskInput {
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  params: P8Params;
  doneSummary: P8DoneSummary;
  managerNotes: string;
  ownerNumbers: string;
  /** 다음 달 P7 계획 요약 (없으면 null) */
  nextMonthPlan: unknown | null;
}

export function runMonthlyReport(run: AiRun, input: MonthlyReportTaskInput): Promise<PipelineResult<P8Output>> {
  return runWholeTask<P8Output, P8Output>(run, {
    promptId: "P8",
    params: input.params,
    checkCtx: input.checkCtx,
    vars: (repairs) => ({
      shop_data: { kind: "json", value: input.shopData, emptyAsNone: false },
      params: { kind: "json", value: input.params, emptyAsNone: false },
      done_summary: { kind: "json", value: input.doneSummary, emptyAsNone: false },
      manager_notes: { kind: "text", value: input.managerNotes, maxChars: TAG_LIMITS.managerNotes },
      owner_numbers: { kind: "text", value: input.ownerNumbers, maxChars: TAG_LIMITS.ownerNumbers },
      next_month_plan: input.nextMonthPlan ? { kind: "json", value: input.nextMonthPlan } : null,
      repair_reasons: { kind: "json", value: repairs },
    }),
    evaluate: (output) =>
      evaluateMonthlyReport(output, input.params, { doneSummary: input.doneSummary, managerNotes: input.managerNotes, ownerNumbers: input.ownerNumbers }),
  });
}
