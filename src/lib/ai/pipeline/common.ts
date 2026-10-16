import "server-only";
import type { CheckShopContext } from "@/lib/checks/copy";
import type { PromptId } from "@/lib/types";
import { PROMPTS, RETRY_MAX_TOKENS } from "../prompts";
import type { RawFailureReason } from "../runtime/types";
import type { AiRun, CallResult, TagValues } from "../runtime/run";
import type { AiFailureReason, RepairReason, ServerCheckFinding } from "../types";

/**
 * 작업 실행(pipeline) 공용 도우미.
 * engine-prompts.md "응답 처리 순서", "자동 재생성 규칙".
 */

/** 자동 재생성 최대 횟수 */
export const MAX_REPAIR_ROUNDS = 2;

export type PipelineOk<T> = {
  ok: true;
  data: T;
  /** 생성 기록에 남길 <params> (첫 호출 기준) */
  params: unknown;
  warnings: ServerCheckFinding[];
  /** 서버가 덧붙인 안내 (원장님께 보여 줄 한국어) */
  notes: string[];
};
export type PipelineFail = { ok: false; reason: AiFailureReason; message: string; status: number; missingInfo?: string[] };
export type PipelineResult<T> = PipelineOk<T> | PipelineFail;

export const FAILURE_MESSAGES: Record<RawFailureReason | "checks_failed" | "daily_retry_cap", string> = {
  api_error: "AI 연결이 잠시 원활하지 않아요. 잠시 후 다시 시도해 주세요. (이번 시도는 횟수에서 빠지지 않아요)",
  max_tokens: "글이 너무 길어져 끝까지 만들지 못했어요. 잠시 후 다시 시도해 주세요. (횟수에서 빠지지 않아요)",
  refusal: "이번 요청은 AI 가 만들지 못했어요. '다시 만들기'를 눌러 주세요. (횟수에서 빠지지 않아요)",
  no_text: "결과를 읽지 못했어요. 다시 만들어 주세요. (횟수에서 빠지지 않아요)",
  invalid_json: "결과를 읽지 못했어요. 다시 만들어 주세요. (횟수에서 빠지지 않아요)",
  schema_mismatch: "결과 모양이 맞지 않아 저장하지 않았어요. 다시 만들어 주세요. (횟수에서 빠지지 않아요)",
  checks_failed: "검사를 통과한 문구를 만들지 못했어요. 요청을 바꿔 다시 만들거나 직접 써 주세요. (횟수에서 빠지지 않아요)",
  daily_retry_cap: "오늘은 다시 만들기를 많이 해서 잠시 쉬어 가요. 내일 다시 시도해 주세요.",
};

export function fail(reason: AiFailureReason, message: string, status = 502, missingInfo?: string[]): PipelineFail {
  return { ok: false, reason, message, status, ...(missingInfo ? { missingInfo } : {}) };
}

export function failFromCall(result: Extract<CallResult, { ok: false }>): PipelineFail {
  return fail(result.reason, FAILURE_MESSAGES[result.reason], 502);
}

export function missingData(message: string, missingInfo: string[]): PipelineFail {
  return fail("missing_data", message, 400, missingInfo);
}

/**
 * 한 번 부르고, max_tokens 로 끝까지 안 나오면 스트리밍 + 64000 으로 한 번만 다시 부른다.
 * (같은 한도로 다시 보내면 같은 자리에서 다시 잘리므로, 이미 64000 이면 다시 부르지 않는다)
 * refusal 은 다시 부르지 않는다 (서버 측 fallback 이 이미 다른 모델로 다시 실행한 결과).
 */
export async function callWithLengthRetry(
  run: AiRun,
  promptId: PromptId,
  vars: TagValues,
  opts: { auto: boolean; repairRound: number; retryOfLocal?: number | null; maxTokens?: number; stream?: boolean; checkCtx: CheckShopContext },
): Promise<CallResult> {
  const first = await run.call(promptId, vars, opts);
  if (first.ok || first.reason !== "max_tokens") return first;
  const usedMax = opts.maxTokens ?? PROMPTS[promptId].maxTokens;
  if (usedMax >= RETRY_MAX_TOKENS || !run.canAutoRetry(promptId)) return first;
  return run.call(promptId, vars, {
    ...opts,
    auto: true,
    retryOfLocal: opts.retryOfLocal ?? first.local,
    maxTokens: RETRY_MAX_TOKENS,
    stream: true,
  });
}

export interface WholeEvaluation<D> {
  draft: D;
  repairs: RepairReason[];
  /** 저장하면 안 되는 문제가 남았는지 */
  fatal: boolean;
  warnings: ServerCheckFinding[];
}

/**
 * 필드끼리 이어진 글(P4·P5·P6·P7·P8·P10)의 실행: 문제가 있으면 repair_reasons 를 넣어 전체를 다시 만든다 (최대 2회).
 * 마지막에도 문제가 남으면: fatal 이면 실패, 아니면 통과한 부분만 경고와 함께 돌려준다.
 */
export async function runWholeTask<O, D>(
  run: AiRun,
  args: {
    promptId: PromptId;
    params: unknown;
    checkCtx: CheckShopContext;
    vars: (repairs: RepairReason[]) => TagValues;
    evaluate: (output: O) => WholeEvaluation<D>;
    /** 이 값보다 좋은(문제가 적은) 회차를 고른다. 기본은 repairs 수 */
    score?: (e: WholeEvaluation<D>) => number;
  },
): Promise<PipelineResult<D>> {
  // 이 작업의 첫 호출 순번 (자동 재생성의 retryOf)
  const rootLocal = run.entries.length;
  const first = await callWithLengthRetry(run, args.promptId, args.vars([]), { auto: false, repairRound: 0, checkCtx: args.checkCtx });
  if (!first.ok) return failFromCall(first);
  let bestLocal = first.local;
  let best = args.evaluate(first.data as O);
  const score = args.score ?? ((e: WholeEvaluation<D>) => (e.fatal ? 1000 : 0) + e.repairs.length);

  for (let round = 1; round <= MAX_REPAIR_ROUNDS && best.repairs.length > 0; round += 1) {
    if (!run.canAutoRetry(args.promptId)) break;
    const next = await callWithLengthRetry(run, args.promptId, args.vars(best.repairs), {
      auto: true,
      repairRound: round,
      retryOfLocal: rootLocal,
      checkCtx: args.checkCtx,
    });
    if (!next.ok) break;
    const evaluated = args.evaluate(next.data as O);
    if (score(evaluated) <= score(best)) {
      best = evaluated;
      bestLocal = next.local;
    }
  }
  if (best.fatal) {
    return fail("checks_failed", FAILURE_MESSAGES.checks_failed, 502);
  }
  run.markContributed(bestLocal);
  const leftover: ServerCheckFinding[] = best.repairs.map((r) => ({
    path: r.path,
    kind: "count",
    action: "warn",
    text: r.rejected,
    reason: r.reason,
  }));
  return { ok: true, data: best.draft, params: args.params, warnings: [...best.warnings, ...leftover], notes: [] };
}

/** 같은 경고 줄 지우기 */
export function uniqueWarnings(findings: ServerCheckFinding[]): string[] {
  const lines = findings.map((f) => `${f.path}: ${f.reason}`);
  return [...new Set(lines)].slice(0, 50);
}
