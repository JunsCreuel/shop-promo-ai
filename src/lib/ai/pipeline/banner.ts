import "server-only";
import type { BannerSize } from "@/lib/types";
import type { CheckShopContext } from "@/lib/checks/copy";
import {
  bannerLockedCopy,
  bannerOutputOf,
  bannerRegenParams,
  bannerRepairReasons,
  evaluateBannerRound,
  evaluateConditionsRound,
  mergeBannerOutcomes,
} from "@/lib/checks/tasks/banner";
import type { AiRun, TagValues } from "../runtime/run";
import { TAG_LIMITS } from "../sanitize";
import type { P3Output, P3Params, P3_1Output, P3_1Params, PromptShopData, RepairReason, ServerCheckFinding } from "../types";
import { callWithLengthRetry, fail, FAILURE_MESSAGES, failFromCall, MAX_REPAIR_ROUNDS, type PipelineResult } from "./common";

/**
 * P3 배너 문구 + P3-1 조건 줄 줄이기.
 * P3 자동 재생성: 한 크기에서 탈락한 순번은 세 크기 모두에서 버리고, 그 칸만 남긴 params.sizes 로 P3 를 다시 불러
 * 세 크기를 함께 만든다 (count = 버린 순번 수). 같은 배너의 다른 칸 통과 문구는 <locked_copy> 에.
 */

export interface BannerTaskInput {
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  params: P3Params;
  targetEvent: unknown | null;
  noticeInput: unknown | null;
  ownerRequest: string;
}

function bannerVars(input: BannerTaskInput, params: P3Params, locked: Array<{ size: BannerSize; slotId: string; text: string }>, repairs: RepairReason[]): TagValues {
  return {
    shop_data: { kind: "json", value: input.shopData, emptyAsNone: false },
    params: { kind: "json", value: params, emptyAsNone: false },
    target_event: input.targetEvent ? { kind: "json", value: input.targetEvent } : null,
    notice_input: input.noticeInput ? { kind: "json", value: input.noticeInput } : null,
    locked_copy: { kind: "json", value: locked },
    owner_request: { kind: "text", value: input.ownerRequest, maxChars: TAG_LIMITS.ownerRequest },
    repair_reasons: { kind: "json", value: repairs },
  };
}

export async function runBanner(run: AiRun, input: BannerTaskInput): Promise<PipelineResult<P3Output>> {
  const ctx = input.checkCtx;
  const rootLocal = run.entries.length;
  const first = await callWithLengthRetry(run, "P3", bannerVars(input, input.params, [], []), { auto: false, repairRound: 0, checkCtx: ctx });
  if (!first.ok) return failFromCall(first);
  run.markContributed(first.local);
  const round0 = evaluateBannerRound(first.data as P3Output, input.params, ctx);
  let outcomes = round0.outcomes;
  const warnings: ServerCheckFinding[] = [...round0.warnings];
  const notApplied = round0.notApplied;

  for (let round = 1; round <= MAX_REPAIR_ROUNDS; round += 1) {
    const regen = bannerRegenParams(input.params, outcomes);
    if (!regen || !run.canAutoRetry("P3")) break;
    const regenIds = new Set(regen.sizes.flatMap((s) => s.slots.map((x) => x.slotId)));
    const r = await callWithLengthRetry(run, "P3", bannerVars(input, regen, bannerLockedCopy(outcomes, regenIds), bannerRepairReasons(regen, outcomes)), {
      auto: true,
      repairRound: round,
      retryOfLocal: rootLocal,
      checkCtx: ctx,
    });
    if (!r.ok) break;
    run.markContributed(r.local);
    const next = evaluateBannerRound(r.data as P3Output, regen, ctx);
    warnings.push(...next.warnings);
    outcomes = mergeBannerOutcomes(outcomes, next.outcomes);
  }

  const data = bannerOutputOf(input.params, { outcomes, recommendedPhotoId: round0.recommendedPhotoId, notApplied });
  const empty = [...outcomes.values()].filter((o) => Object.values(o.passed).every((list) => (list?.length ?? 0) === 0));
  if (empty.length === outcomes.size) return fail("checks_failed", FAILURE_MESSAGES.checks_failed);
  const notes = empty.map((o) => `${o.slotId}: 이 칸은 직접 써 주세요. (${o.rejected[0]?.reason ?? "검사를 통과한 후보가 없어요."})`);
  return { ok: true, data, params: input.params, warnings, notes };
}

export interface ConditionsTaskInput {
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  params: P3_1Params;
  /** <target_event> (그 이벤트의 문구용 데이터, conditions 원문 포함) */
  targetEvent: { conditions: string } & Record<string, unknown>;
  /** P3 를 만들면서 서버가 스스로 부르면 true (triggeredBy system) */
  auto: boolean;
}

/** P3-1: 크기별 조건 줄 제안. 숫자 대조·제한어·글자 수를 통과한 것만 */
export async function runConditions(run: AiRun, input: ConditionsTaskInput): Promise<PipelineResult<P3_1Output>> {
  const ctx = input.checkCtx;
  const rootLocal = run.entries.length;
  const vars = (params: P3_1Params, repairs: RepairReason[]): TagValues => ({
    shop_data: { kind: "json", value: input.shopData, emptyAsNone: false },
    params: { kind: "json", value: params, emptyAsNone: false },
    target_event: { kind: "json", value: input.targetEvent },
    repair_reasons: { kind: "json", value: repairs },
  });
  const first = await callWithLengthRetry(run, "P3-1", vars(input.params, []), { auto: input.auto, repairRound: 0, checkCtx: ctx });
  if (!first.ok) return failFromCall(first);
  run.markContributed(first.local);
  const round0 = evaluateConditionsRound(first.data as P3_1Output, input.params, input.targetEvent.conditions, ctx);
  const versions = new Map(round0.versions);
  let last = round0;

  for (let round = 1; round <= MAX_REPAIR_ROUNDS; round += 1) {
    const missing = input.params.sizes.filter((s) => !versions.has(s.size));
    if (missing.length === 0) break;
    const params = { sizes: missing };
    const repairs = last.rejected.map((r) => ({ path: `versions[${r.size}]`, rejected: r.text, reason: r.reason }));
    if (repairs.length === 0) repairs.push({ path: "versions", rejected: "", reason: "요청한 크기의 줄인 조건이 빠졌어요." });
    const r = await callWithLengthRetry(run, "P3-1", vars(params, repairs), { auto: true, repairRound: round, retryOfLocal: rootLocal, checkCtx: ctx });
    if (!r.ok) break;
    last = evaluateConditionsRound(r.data as P3_1Output, params, input.targetEvent.conditions, ctx);
    if (last.versions.size > 0) run.markContributed(r.local);
    for (const [size, v] of last.versions) versions.set(size, v);
  }

  const ordered = input.params.sizes.flatMap((s) => (versions.has(s.size) ? [versions.get(s.size)!] : []));
  if (ordered.length === 0) return fail("checks_failed", "조건 원문을 줄인 문장을 만들지 못했어요. 조건 원문을 조금 줄여 주시거나 더 큰 크기를 써 주세요.");
  const notes = ordered
    .filter((v) => !v.keptAllConditions)
    .map((v) => `${v.size}: 조건을 모두 남기면 글자 수를 넘어서 저장을 제안하지 않아요. 조건 원문을 줄이거나 더 큰 크기를 써 주세요.`);
  const dropped = input.params.sizes.filter((s) => !versions.has(s.size)).map((s) => `${s.size}: 줄인 조건을 만들지 못했어요.`);
  return { ok: true, data: { versions: ordered }, params: input.params, warnings: [], notes: [...notes, ...dropped] };
}
