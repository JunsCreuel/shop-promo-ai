import "server-only";
import type { CheckShopContext } from "@/lib/checks/copy";
import { validateP9Issues } from "@/lib/checks/tasks/quality";
import { RETRY_MAX_TOKENS } from "../prompts";
import type { AiRun } from "../runtime/run";
import type { P9CopyItem, P9Issue, P9Params, PromptShopDataFull, ServerCheckFinding } from "../types";

/**
 * P9 공개 전 검사. engine-prompts.md "P9 품질 검사".
 * - 호출이 실패하면(API 오류, refusal, max_tokens, 잘못된 JSON) 1회 다시 시도한다
 * - 그래도 실패하면 status "failed" → 코드 검사만 통과한 상태로 공개를 허용하고 generations 에 p9Status "failed"
 * - issue 는 서버가 검증한다: path 가 copyPaths 안, quote 가 그 text 안에 실제로 있어야 남긴다
 */

export interface QualityCheckInput {
  shopDataFull: PromptShopDataFull;
  checkCtx: CheckShopContext;
  params: P9Params;
  copy: P9CopyItem[];
  /** 서버 코드 검사가 이미 찾은 문제 (<server_findings>) */
  serverFindings: ServerCheckFinding[];
}

export type QualityCheckResult =
  | { status: "checked"; issues: P9Issue[]; dropped: number }
  | { status: "failed"; reason: string };

export async function runQualityCheck(run: AiRun, input: QualityCheckInput): Promise<QualityCheckResult> {
  const vars = {
    shop_data_full: { kind: "json" as const, value: input.shopDataFull, emptyAsNone: false },
    params: { kind: "json" as const, value: input.params, emptyAsNone: false },
    output: { kind: "json" as const, value: { copy: input.copy }, emptyAsNone: false },
    server_findings: {
      kind: "json" as const,
      value: input.serverFindings.map((f) => ({ path: f.path, kind: f.kind, action: f.action, reason: f.reason })),
    },
  };
  const rootLocal = run.entries.length;
  let result = await run.call("P9", vars, { auto: false, repairRound: 0, checkCtx: input.checkCtx });
  if (!result.ok) {
    const lengthIssue = result.reason === "max_tokens";
    result = await run.call("P9", vars, {
      auto: true,
      repairRound: 1,
      retryOfLocal: rootLocal,
      checkCtx: input.checkCtx,
      ...(lengthIssue ? { maxTokens: RETRY_MAX_TOKENS, stream: true } : {}),
    });
  }
  if (!result.ok) return { status: "failed", reason: result.reason };
  run.markContributed(result.local);
  const validation = validateP9Issues(result.data as { verdict: "pass" | "warn" | "block"; issues: P9Issue[] }, input.params, input.copy);
  return { status: "checked", issues: validation.issues, dropped: validation.dropped };
}
