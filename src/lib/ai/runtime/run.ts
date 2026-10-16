import "server-only";
import { DAILY_UNCOUNTED_RETRY_CAP } from "@/config/plans";
import type { CheckShopContext } from "@/lib/checks/copy";
import { recordAiUsage } from "@/lib/db";
import type { NewAiUsageInput, PlanId, PromptId, TriggeredBy } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { runMockPrompt, MOCK_MODEL, type MockInjectKind } from "../mock";
import { P0_COMMON, PROMPTS, promptVersionOf, schemaVersionOf, type PromptConfig } from "../prompts";
import { renderTemplate, sanitizeForTag, type TagInput } from "../sanitize";
import { AI_MODEL, type AiRunMode } from "../types";
import { computeCostUsd, PRICE_TABLE_VERSION, usedFallback } from "./cost";
import { runPrompt } from "./live";
import type { CallMeta, RawFailureReason, ResponseLike, UsageRecorder } from "./types";

/**
 * 요청 하나(버튼 한 번) 동안의 AI 호출을 묶는다.
 *
 * - 호출마다 aiUsage 기록을 하나씩 모아 두었다가 끝에서 한꺼번에 저장한다 (flush).
 *   저장 여부(saved)와 횟수 차감(countedToQuota)은 요청이 끝나야 알 수 있어서다.
 *   flush 는 서비스 코드의 finally 에서 부르므로 오류로 끝나도 기록은 남는다.
 * - 버튼 한 번에 횟수는 한 번만 센다: 저장에 쓰인 첫 호출(countedLocal)만 countedToQuota=true.
 *   자동 재생성·재시도는 triggeredBy "system", retryOf = 원래 호출, repairRound 로 묶는다.
 * - 횟수에 넣지 않는 실패와 자동 재생성은 가게당 하루 20회까지 (P9·P3-1 은 이 한도에 넣지 않음).
 */

/** 하루 한도(20회)에 넣지 않는 작업 */
export const NOT_DAILY_CAPPED: ReadonlySet<PromptId> = new Set<PromptId>(["P9", "P3-1"]);

export type TagValues = Record<string, TagInput>;

export interface CallOptions {
  /** 서버가 스스로 부른 호출 (자동 재생성·재시도·자동 P3-1) → triggeredBy "system" */
  auto: boolean;
  repairRound: number;
  /** 원래 호출의 순번 (자동 호출이면) */
  retryOfLocal?: number | null;
  maxTokens?: number;
  stream?: boolean;
  /** mock 결과를 고를 때 쓰는 검사 재료 */
  checkCtx: CheckShopContext;
}

export type CallResult =
  | { ok: true; data: unknown; local: number }
  | { ok: false; reason: RawFailureReason; stopCategory?: string | null; local: number };

interface UsageEntry extends Omit<NewAiUsageInput, "shopId" | "plan" | "saved" | "countedToQuota" | "retryOf"> {
  retryOfLocal: number | null;
  auto: boolean;
  ok: boolean;
  contributed: boolean;
}

export interface AiRunInit {
  shopId: string;
  plan: PlanId;
  /** 버튼을 누른 사람 */
  triggeredBy: Exclude<TriggeredBy, "system">;
  mode: AiRunMode;
  /** 오늘 이미 쓴 "횟수에 넣지 않는 실패·자동 재생성" 수 */
  dailyUsed: number;
  /** mock 위반 넣기 (개발·테스트 전용) */
  mockInject?: MockInjectKind | null;
}

export class AiRun implements UsageRecorder {
  readonly entries: UsageEntry[] = [];
  private flushed = false;
  /** flush 뒤 entries 와 같은 순서의 aiUsage id (저장 실패면 null) */
  private savedIds: Array<string | null> = [];

  constructor(readonly init: AiRunInit) {}

  get mode(): AiRunMode {
    return this.init.mode;
  }

  // ── aiUsage 기록 모으기 (UsageRecorder) ──

  recordUsage(id: PromptId, cfg: PromptConfig, res: ResponseLike, meta: CallMeta, requestId: string | null): void {
    const requestedModel = this.init.mode === "mock" ? MOCK_MODEL : AI_MODEL;
    const refusal = res.stop_reason === "refusal";
    if (refusal) {
      // 운영자 알림용 (가게 id 와 분류만, 글 내용은 남기지 않음)
      console.warn(`[ai] refusal shop=${this.init.shopId} prompt=${id} category=${res.stop_details?.category ?? "null"}`);
    }
    this.entries.push({
      triggeredBy: meta.triggeredBy,
      promptId: id,
      promptVersion: promptVersionOf(id),
      schemaVersion: schemaVersionOf(id),
      model: requestedModel,
      servedModel: res.model ?? null,
      fallbackUsed: usedFallback(res.usage),
      effort: cfg.effort,
      maxTokens: meta.maxTokens,
      streamed: meta.stream,
      inputTokens: res.usage.input_tokens ?? 0,
      outputTokens: res.usage.output_tokens ?? 0,
      cacheReadInputTokens: res.usage.cache_read_input_tokens ?? 0,
      cacheCreationInputTokens: res.usage.cache_creation_input_tokens ?? 0,
      stopReason: res.stop_reason,
      stopDetailsCategory: refusal ? (res.stop_details?.category ?? null) : null,
      errorType: null,
      httpStatus: 200,
      requestId,
      repairRound: meta.repairRound,
      latencyMs: Math.round(meta.latencyMs),
      createdAt: nowIso(),
      costUsd: computeCostUsd(res.usage, requestedModel, cfg.systemCacheTtl),
      priceTableVersion: PRICE_TABLE_VERSION,
      retryOfLocal: meta.retryOfLocal,
      auto: meta.triggeredBy === "system",
      ok: false,
      contributed: false,
    });
  }

  recordError(
    id: PromptId,
    cfg: PromptConfig,
    _err: unknown,
    meta: CallMeta,
    info: { errorType: string; httpStatus: number | null; requestId: string | null },
  ): void {
    console.warn(`[ai] api error shop=${this.init.shopId} prompt=${id} type=${info.errorType} status=${info.httpStatus ?? "-"} request=${info.requestId ?? "-"}`);
    this.entries.push({
      triggeredBy: meta.triggeredBy,
      promptId: id,
      promptVersion: promptVersionOf(id),
      schemaVersion: schemaVersionOf(id),
      model: this.init.mode === "mock" ? MOCK_MODEL : AI_MODEL,
      servedModel: null,
      fallbackUsed: false,
      effort: cfg.effort,
      maxTokens: meta.maxTokens,
      streamed: meta.stream,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadInputTokens: 0,
      cacheCreationInputTokens: 0,
      stopReason: null,
      stopDetailsCategory: null,
      errorType: info.errorType,
      httpStatus: info.httpStatus,
      requestId: info.requestId,
      repairRound: meta.repairRound,
      latencyMs: Math.round(meta.latencyMs),
      createdAt: nowIso(),
      costUsd: 0,
      priceTableVersion: PRICE_TABLE_VERSION,
      retryOfLocal: meta.retryOfLocal,
      auto: meta.triggeredBy === "system",
      ok: false,
      contributed: false,
    });
  }

  // ── 호출 ──

  /** mock 위반은 첫 호출에만 (max_tokens_twice 는 두 번째까지) */
  private injectFor(local: number): MockInjectKind | null {
    const inject = this.init.mockInject ?? null;
    if (!inject) return null;
    if (inject === "max_tokens_twice") return local <= 1 ? inject : null;
    return local === 0 ? inject : null;
  }

  async call(promptId: PromptId, vars: TagValues, opts: CallOptions): Promise<CallResult> {
    const cfg = PROMPTS[promptId];
    const dataVar = vars[cfg.dataTagName];
    if (!dataVar) throw new Error(`[ai] ${promptId} 의 ${cfg.dataTagName} 값이 없어요.`);
    const restValues: Record<string, string> = {};
    for (const name of cfg.restVariables) {
      if (!(name in vars)) throw new Error(`[ai] ${promptId} 의 {{${name}}} 값이 없어요 (설정 오류).`);
      restValues[name] = sanitizeForTag(vars[name]);
    }
    const dataTag = renderTemplate(cfg.dataTemplate, { [cfg.dataTagName]: sanitizeForTag(dataVar) });
    const rest = renderTemplate(cfg.restTemplate, restValues);

    const local = this.entries.length;
    const meta = {
      triggeredBy: opts.auto ? ("system" as const) : this.init.triggeredBy,
      repairRound: opts.repairRound,
      retryOfLocal: opts.retryOfLocal ?? null,
    };
    const result =
      this.init.mode === "live"
        ? await runPrompt(promptId, dataTag, rest, { maxTokens: opts.maxTokens, stream: opts.stream, meta, recorder: this })
        : await runMockPrompt(
            {
              promptId,
              vars: Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, v ? v.value : null])),
              checkCtx: opts.checkCtx,
              inject: this.injectFor(local),
              sizes: { system: P0_COMMON.length + cfg.task.length, data: dataTag.length, rest: rest.length },
            },
            { maxTokens: opts.maxTokens, stream: opts.stream, meta, recorder: this },
          );
    const entry = this.entries[local];
    if (entry) entry.ok = result.ok;
    return { ...result, local };
  }

  // ── 하루 한도 ──

  /** 이번 요청에서 생긴 "횟수에 넣지 않는 실패·자동 재생성" 수 (P9·P3-1 제외) */
  uncountedSoFar(): number {
    return this.entries.filter((e) => !NOT_DAILY_CAPPED.has(e.promptId) && (e.auto || !e.ok)).length;
  }

  /** 자동 재생성·재시도를 더 해도 되는지 */
  canAutoRetry(promptId: PromptId): boolean {
    if (NOT_DAILY_CAPPED.has(promptId)) return true;
    return this.init.dailyUsed + this.uncountedSoFar() < DAILY_UNCOUNTED_RETRY_CAP;
  }

  markContributed(local: number): void {
    const entry = this.entries[local];
    if (entry) entry.contributed = true;
  }

  /** 저장에 쓰인 첫 호출 (횟수 차감 대상) */
  firstContributing(promptIds: PromptId[]): number | null {
    const index = this.entries.findIndex((e) => e.contributed && promptIds.includes(e.promptId));
    return index >= 0 ? index : null;
  }

  // ── 저장 ──

  /**
   * 모은 기록을 aiUsage 에 저장한다 (한 번만). 저장한 문서 id 목록을 돌려준다.
   * generationSaved: 생성 기록을 저장했는지, countedLocal: 횟수에 넣을 호출 순번 (없으면 null)
   */
  async flush(options: { generationSaved: boolean; countedLocal: number | null }): Promise<string[]> {
    if (this.flushed) return [];
    this.flushed = true;
    const ids: Array<string | null> = [];
    for (const [local, entry] of this.entries.entries()) {
      const { retryOfLocal, auto: _auto, ok: _ok, contributed, ...fields } = entry;
      void _auto;
      void _ok;
      const counted = options.generationSaved && options.countedLocal === local;
      const input: NewAiUsageInput = {
        ...fields,
        // 횟수에 넣는 기록은 버튼을 누른 사람(원장님·매니저 몫)으로 센다. 재시도 호출이 저장에 쓰였어도 그 사람의 1회다.
        triggeredBy: counted ? this.init.triggeredBy : fields.triggeredBy,
        shopId: this.init.shopId,
        plan: this.init.plan,
        saved: options.generationSaved && contributed,
        countedToQuota: counted,
        retryOf: retryOfLocal !== null ? (ids[retryOfLocal] ?? null) : null,
      };
      try {
        ids.push(await recordAiUsage(input));
      } catch (err) {
        console.error(`[ai] aiUsage 저장 실패 shop=${this.init.shopId} prompt=${entry.promptId}`, (err as Error).message);
        ids.push(null);
      }
    }
    this.savedIds = ids;
    return ids.filter((id): id is string => id !== null);
  }

  /** flush 뒤: 이 작업들의 aiUsage id (생성 기록의 aiUsageIds) */
  usageIdsFor(promptIds: PromptId[]): string[] {
    return this.savedIds.filter((id, i): id is string => id !== null && promptIds.includes(this.entries[i].promptId));
  }
}
