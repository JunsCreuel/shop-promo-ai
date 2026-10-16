import "server-only";
import type { CheckShopContext } from "@/lib/checks/copy";
import {
  evaluateLandingRound,
  evaluateSlotRound,
  landingRepairReasons,
  mergeLandingOutcomes,
  slotRepairReasons,
  slotsToRegenerate,
  type SlotOutcome,
} from "@/lib/checks/tasks/landing";
import { normalizeForCompare } from "@/lib/checks/text";
import { PROMPTS, RETRY_MAX_TOKENS } from "../prompts";
import type { AiRun, TagValues } from "../runtime/run";
import { TAG_LIMITS } from "../sanitize";
import type { CopySlotConfig, LockedCopy, P1Output, P1Params, P2Output, P2Params, PromptShopData, RepairReason, ServerCheckFinding } from "../types";
import { callWithLengthRetry, fail, FAILURE_MESSAGES, failFromCall, MAX_REPAIR_ROUNDS, type PipelineResult } from "./common";

/**
 * P1 랜딩 문구 전체 생성 + P2 칸 하나 다시 만들기.
 *
 * P1 자동 재생성 (engine-prompts.md "자동 재생성 규칙"):
 * - 위반 칸만 모아 P1 을 다시 부른다 (params.slots = 위반 칸, count = 모자란 수, repair_reasons = 칸별 이유)
 * - group 이 있는 칸이 탈락하면 같은 group 칸을 함께 다시 만든다
 * - 다시 만들지 않는 칸의 통과 후보(칸마다 첫 후보)와 원장님이 고친 칸은 <locked_copy> 에
 * - 다시 만들 칸이 하나면 P2(surface: landing)를 repair_reasons, nearby_copy 와 함께 쓴다
 * - 최대 2회. 그래도 모자라면 통과한 후보만, 하나도 없으면 "이 칸은 직접 써 주세요"
 * max_tokens: 스트리밍 64000 으로 1회 다시, 그래도 잘리면 params.slots 를 반으로 나눠(같은 group 은 같은 쪽) 두 번 부른다.
 */

export interface LandingTaskInput {
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  templateId: string;
  /** 만들 칸 (원장님이 고친 칸은 서버가 미리 뺌) */
  slots: CopySlotConfig[];
  /** 원장님이 고친 칸 (참고만) */
  ownerLocked: LockedCopy[];
}

function landingVars(data: PromptShopData, params: P1Params, locked: LockedCopy[], repairs: RepairReason[]): TagValues {
  return {
    shop_data: { kind: "json", value: data, emptyAsNone: false },
    params: { kind: "json", value: params, emptyAsNone: false },
    locked_copy: { kind: "json", value: locked.map(({ slotId, text }) => ({ slotId, text })) },
    repair_reasons: { kind: "json", value: repairs },
  };
}

/** group 을 나누지 않고 칸 목록을 반으로 */
export function splitSlotsInHalf(slots: CopySlotConfig[]): [CopySlotConfig[], CopySlotConfig[]] {
  const units: CopySlotConfig[][] = [];
  const byGroup = new Map<string, CopySlotConfig[]>();
  for (const slot of slots) {
    if (!slot.group) {
      units.push([slot]);
      continue;
    }
    if (!byGroup.has(slot.group)) {
      const unit: CopySlotConfig[] = [];
      byGroup.set(slot.group, unit);
      units.push(unit);
    }
    byGroup.get(slot.group)!.push(slot);
  }
  const total = slots.length;
  const first: CopySlotConfig[] = [];
  const second: CopySlotConfig[] = [];
  for (const unit of units) (first.length + unit.length <= total / 2 || first.length === 0 ? first : second).push(...unit);
  return [first, second];
}

export async function runLanding(run: AiRun, input: LandingTaskInput): Promise<PipelineResult<P1Output>> {
  const cfg = PROMPTS.P1;
  const params: P1Params = { templateId: input.templateId, slots: input.slots };
  const large = cfg.largeInput && input.slots.length > cfg.largeInput.overSlots;
  const lengthOpts = large ? { maxTokens: cfg.largeInput!.maxTokens, stream: true } : {};
  const ctx = input.checkCtx;
  const rootLocal = run.entries.length;

  // 1) 첫 호출 (+ max_tokens 재시도, 그래도 잘리면 반으로 나눠 두 번)
  let output: P1Output | null = null;
  const first = await callWithLengthRetry(run, "P1", landingVars(input.shopData, params, input.ownerLocked, []), {
    auto: false,
    repairRound: 0,
    checkCtx: ctx,
    ...lengthOpts,
  });
  if (first.ok) {
    output = first.data as P1Output;
    run.markContributed(first.local);
  } else if (first.reason === "max_tokens" && input.slots.length > 1 && run.canAutoRetry("P1")) {
    const halves = splitSlotsInHalf(input.slots);
    const parts: P1Output[] = [];
    for (const half of halves) {
      const part = await run.call("P1", landingVars(input.shopData, { ...params, slots: half }, input.ownerLocked, []), {
        auto: true,
        repairRound: 0,
        retryOfLocal: rootLocal,
        maxTokens: RETRY_MAX_TOKENS,
        stream: true,
        checkCtx: ctx,
      });
      if (!part.ok) return failFromCall(part);
      run.markContributed(part.local);
      parts.push(part.data as P1Output);
    }
    output = { slots: parts.flatMap((p) => p.slots), missingInfo: parts.flatMap((p) => p.missingInfo) };
  } else {
    return failFromCall(first);
  }

  // 2) 검사
  const firstRound = evaluateLandingRound(output, input.slots, ctx);
  let outcomes = firstRound.outcomes;
  const missingInfo = [...firstRound.missingInfo];
  const warnings: ServerCheckFinding[] = [...firstRound.warnings];

  // 3) 자동 재생성 (최대 2회)
  for (let round = 1; round <= MAX_REPAIR_ROUNDS; round += 1) {
    const regen = slotsToRegenerate(outcomes);
    if (regen.length === 0 || !run.canAutoRetry("P1")) break;
    const regenIds = new Set(regen.map((r) => r.slot.slotId));
    const locked: LockedCopy[] = [
      ...input.ownerLocked,
      ...[...outcomes.values()]
        .filter((o) => !regenIds.has(o.slot.slotId) && !o.needsCheck && o.passed[0])
        .map((o) => ({ slotId: o.slot.slotId, text: o.passed[0] })),
    ];
    const reasons = landingRepairReasons(regen, outcomes);

    if (regen.length === 1) {
      // 칸 하나만 고치면 P2 (surface: landing)
      const { slot, count } = regen[0];
      const p2Params: P2Params = { surface: "landing", bannerType: "", size: "", season: "", slot, count };
      const r = await callWithLengthRetry(run, "P2", slotVars(input.shopData, p2Params, { nearby: locked, repairs: slotRepairReasonsFor(reasons) }), {
        auto: true,
        repairRound: round,
        retryOfLocal: rootLocal,
        checkCtx: ctx,
      });
      if (!r.ok) break;
      run.markContributed(r.local);
      const slotRound = evaluateSlotRound(r.data as P2Output, p2Params, ctx, "");
      warnings.push(...slotRound.warnings);
      const next = new Map<string, SlotOutcome>([
        [slot.slotId, { slot, passed: slotRound.passed, needsCheck: slotRound.needsCheckOnly, rejected: slotRound.rejected, missing: false }],
      ]);
      outcomes = mergeLandingOutcomes(outcomes, next);
      if (slotRound.needsCheckOnly) for (const needed of slotRound.missingInfo) missingInfo.push({ slotId: slot.slotId, needed });
      continue;
    }

    const regenSlots = regen.map(({ slot, count }) => ({ ...slot, count }));
    const r = await callWithLengthRetry(run, "P1", landingVars(input.shopData, { ...params, slots: regenSlots }, locked, reasons), {
      auto: true,
      repairRound: round,
      retryOfLocal: rootLocal,
      checkCtx: ctx,
      ...(regenSlots.length > (cfg.largeInput?.overSlots ?? Infinity) ? lengthOpts : {}),
    });
    if (!r.ok) break;
    run.markContributed(r.local);
    const next = evaluateLandingRound(r.data as P1Output, regenSlots, ctx);
    warnings.push(...next.warnings);
    missingInfo.push(...next.missingInfo);
    outcomes = mergeLandingOutcomes(outcomes, next.outcomes);
  }

  // 4) 결과 (요청한 칸 순서 그대로)
  const slots = input.slots.map((slot) => ({ slotId: slot.slotId, candidates: outcomes.get(slot.slotId)?.passed ?? [] }));
  if (slots.every((s) => s.candidates.length === 0)) return fail("checks_failed", FAILURE_MESSAGES.checks_failed);
  const notes: string[] = [];
  for (const s of slots) {
    if (s.candidates.length === 0) {
      const reason = outcomes.get(s.slotId)?.rejected[0]?.reason ?? "검사를 통과한 후보가 없어요.";
      notes.push(`${s.slotId}: 이 칸은 직접 써 주세요. (${reason})`);
    }
  }
  const neededSlots = new Set(slots.map((s) => s.slotId));
  const seen = new Set<string>();
  const finalMissing = missingInfo.filter((m) => {
    const key = `${m.slotId}::${normalizeForCompare(m.needed)}`;
    if (!neededSlots.has(m.slotId) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { ok: true, data: { slots, missingInfo: finalMissing }, params, warnings, notes };
}

// ─────────────────────────────────────────────────────────────
// P2 칸 하나 다시 만들기
// ─────────────────────────────────────────────────────────────

export interface SlotTaskInput {
  shopData: PromptShopData;
  checkCtx: CheckShopContext;
  params: P2Params;
  currentText: string;
  nearby: LockedCopy[];
  targetEvent: unknown | null;
  noticeInput: unknown | null;
  ownerRequest: string;
}

function slotRepairReasonsFor(reasons: RepairReason[]): RepairReason[] {
  // P1 경로("slots[0].candidates[1]")를 P2 경로("candidates[1]")로
  return reasons.map((r) => ({ ...r, path: r.path.replace(/^slots\[\d+\]\.?/, "") || "candidates" }));
}

function slotVars(
  data: PromptShopData,
  params: P2Params,
  extra: { currentText?: string; nearby?: LockedCopy[]; targetEvent?: unknown; noticeInput?: unknown; ownerRequest?: string; repairs?: RepairReason[] },
): TagValues {
  return {
    shop_data: { kind: "json", value: data, emptyAsNone: false },
    params: { kind: "json", value: params, emptyAsNone: false },
    current_text: { kind: "text", value: extra.currentText ?? "", maxChars: TAG_LIMITS.currentText },
    nearby_copy: { kind: "json", value: (extra.nearby ?? []).map((n) => (n.size ? { size: n.size, slotId: n.slotId, text: n.text } : { slotId: n.slotId, text: n.text })) },
    target_event: extra.targetEvent ? { kind: "json", value: extra.targetEvent } : null,
    notice_input: extra.noticeInput ? { kind: "json", value: extra.noticeInput } : null,
    owner_request: { kind: "text", value: extra.ownerRequest ?? "", maxChars: TAG_LIMITS.ownerRequest },
    repair_reasons: { kind: "json", value: extra.repairs ?? [] },
  };
}

export async function runSlot(run: AiRun, input: SlotTaskInput): Promise<PipelineResult<P2Output>> {
  const ctx = input.checkCtx;
  const rootLocal = run.entries.length;
  const base = { currentText: input.currentText, nearby: input.nearby, targetEvent: input.targetEvent, noticeInput: input.noticeInput, ownerRequest: input.ownerRequest };
  const first = await callWithLengthRetry(run, "P2", slotVars(input.shopData, input.params, base), { auto: false, repairRound: 0, checkCtx: ctx });
  if (!first.ok) return failFromCall(first);
  run.markContributed(first.local);
  const firstRound = evaluateSlotRound(first.data as P2Output, input.params, ctx, input.currentText);
  let passed = firstRound.passed;
  let needsCheckOnly = firstRound.needsCheckOnly;
  let lastRound = firstRound;
  const missingInfo = [...firstRound.missingInfo];
  const warnings = [...firstRound.warnings];
  let notApplied = firstRound.notApplied;

  for (let round = 1; round <= MAX_REPAIR_ROUNDS; round += 1) {
    const deficit = input.params.count - passed.length;
    if (needsCheckOnly || deficit <= 0 || !run.canAutoRetry("P2")) break;
    const params = { ...input.params, count: deficit };
    const r = await callWithLengthRetry(run, "P2", slotVars(input.shopData, params, { ...base, repairs: slotRepairReasons(lastRound, deficit) }), {
      auto: true,
      repairRound: round,
      retryOfLocal: rootLocal,
      checkCtx: ctx,
    });
    if (!r.ok) break;
    const next = evaluateSlotRound(r.data as P2Output, params, ctx, input.currentText);
    lastRound = next;
    warnings.push(...next.warnings);
    if (!notApplied && next.notApplied) notApplied = next.notApplied;
    const fresh = next.passed.filter((t) => !passed.some((p) => normalizeForCompare(p) === normalizeForCompare(t)));
    if (fresh.length > 0) run.markContributed(r.local);
    if (passed.length === 0 && next.needsCheckOnly) {
      needsCheckOnly = true;
      passed = next.passed;
      missingInfo.push(...next.missingInfo);
      run.markContributed(r.local);
    } else if (!next.needsCheckOnly) {
      passed = [...passed, ...fresh].slice(0, input.params.count);
    }
  }
  if (passed.length === 0) return fail("checks_failed", FAILURE_MESSAGES.checks_failed);
  return {
    ok: true,
    data: { candidates: passed, notApplied, missingInfo: [...new Set(missingInfo)] },
    params: input.params,
    warnings,
    notes: passed.length < input.params.count ? [`후보를 ${passed.length}개만 만들었어요. 더 필요하면 다시 만들어 주세요.`] : [],
  };
}
