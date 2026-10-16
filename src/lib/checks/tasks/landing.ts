import type { CopySlotConfig, P1Output, P2Output, P2Params, RepairReason, ServerCheckFinding } from "@/lib/ai/types";
import { checkCandidates, rejectReason, warningsOf } from "../candidates";
import { NEEDS_CHECK, type CheckShopContext, type CopyRules } from "../copy";
import { normalizeForCompare, stripControlChars } from "../text";

/**
 * 랜딩 문구(P1)와 칸 하나 다시 만들기(P2) 검사.
 * engine-prompts.md "P1·P2 서버에서 확인할 것", "자동 재생성 규칙".
 */

export const MISSING_INFO_FALLBACK = "원장님, 이 칸을 채울 정보를 가게 정보에 입력해 주세요.";

/** 랜딩 칸의 검사 규칙: 칸 설정의 maxChars·offerAllowed, "(확인 필요)"는 칸 전체로만 */
export function landingRules(slot: CopySlotConfig, path: string): CopyRules {
  return {
    path,
    maxChars: slot.maxChars,
    offerAllowed: slot.offerAllowed,
    needsCheck: "allowWhole",
    bookingRoute: true,
    benefitSize: "warn",
  };
}

/** 배너 칸의 검사 규칙 (P2 배너, P3): "(확인 필요)" 금지, 혜택 크기 단어 제거 */
export function bannerRules(slot: CopySlotConfig, path: string): CopyRules {
  return {
    path,
    maxChars: slot.maxChars,
    offerAllowed: slot.offerAllowed,
    needsCheck: "forbid",
    bookingRoute: true,
    benefitSize: "remove",
  };
}

export interface RejectedCandidate {
  index: number;
  text: string;
  reason: string;
}

export interface SlotOutcome {
  slot: CopySlotConfig;
  /** 통과한 후보 (같은 group 칸끼리는 같은 순번이 짝) */
  passed: string[];
  /** 칸 전체가 "(확인 필요)" */
  needsCheck: boolean;
  rejected: RejectedCandidate[];
  /** 응답에 이 칸이 아예 없었는지 */
  missing: boolean;
}

export interface LandingRound {
  outcomes: Map<string, SlotOutcome>;
  missingInfo: P1Output["missingInfo"];
  warnings: ServerCheckFinding[];
}

function cleanMissingInfo(list: Array<{ slotId: string; needed: string }>, allowed: Set<string>): P1Output["missingInfo"] {
  const seen = new Set<string>();
  const out: P1Output["missingInfo"] = [];
  for (const item of list ?? []) {
    const needed = stripControlChars(item.needed ?? "", { keepNewlines: false }).trim().slice(0, 200);
    if (!allowed.has(item.slotId) || !needed) continue;
    const key = `${item.slotId}::${needed}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ slotId: item.slotId, needed });
  }
  return out;
}

/**
 * P1 응답 하나를 검사한다.
 * - 요청하지 않은 칸은 버린다 (경고)
 * - 후보마다 공통 코드 검사, 같은 칸 안 중복 제거, 넘치는 후보는 자른다
 * - group 이 같은 칸은 같은 순번끼리 짝: 한쪽이 탈락하면 그 순번은 짝 모두에서 버린다
 * - group 짝 가운데 한쪽만 "(확인 필요)"면 짝 전체를 "(확인 필요)"로 본다
 * - "(확인 필요)" 칸이 missingInfo 에 없으면 서버가 더한다
 */
export function evaluateLandingRound(output: P1Output, requested: CopySlotConfig[], ctx: CheckShopContext): LandingRound {
  const warnings: ServerCheckFinding[] = [];
  const requestedIds = new Set(requested.map((s) => s.slotId));
  const bySlot = new Map<string, string[]>();
  for (const entry of output.slots ?? []) {
    if (!requestedIds.has(entry.slotId)) {
      warnings.push({ path: entry.slotId, kind: "count", action: "warn", text: "", reason: "요청하지 않은 칸이라 버렸어요." });
      continue;
    }
    if (!bySlot.has(entry.slotId)) bySlot.set(entry.slotId, entry.candidates ?? []);
  }

  // 1) 칸마다 검사 (원래 순번 기억)
  const perSlot = new Map<string, { passedIdx: Map<number, string>; needsCheck: boolean; rejected: RejectedCandidate[]; missing: boolean }>();
  for (const slot of requested) {
    const raw = bySlot.get(slot.slotId);
    const verdicts = checkCandidates(raw ?? [], ctx, (i) => landingRules(slot, `${slot.slotId}[${i}]`));
    warnings.push(...warningsOf(verdicts));
    const rejected: RejectedCandidate[] = verdicts
      .filter((v) => !v.ok)
      .map((v) => ({ index: v.index, text: v.text, reason: rejectReason(v.findings) }));
    const okReal = verdicts.filter((v) => v.ok && !v.needsCheck);
    const okNeedsCheck = verdicts.filter((v) => v.ok && v.needsCheck);
    if (okReal.length > 0) {
      for (const v of okNeedsCheck) rejected.push({ index: v.index, text: v.text, reason: "다른 후보와 섞인 \"(확인 필요)\"는 쓸 수 없어요." });
    }
    const passedIdx = new Map<number, string>();
    for (const v of okReal) passedIdx.set(v.index, v.text);
    perSlot.set(slot.slotId, {
      passedIdx,
      needsCheck: okReal.length === 0 && okNeedsCheck.length > 0,
      rejected,
      missing: raw === undefined,
    });
  }

  // 2) group 짝 맞추기
  const groups = new Map<string, CopySlotConfig[]>();
  for (const slot of requested) {
    if (!slot.group) continue;
    groups.set(slot.group, [...(groups.get(slot.group) ?? []), slot]);
  }
  for (const members of groups.values()) {
    if (members.length < 2) continue;
    const states = members.map((m) => perSlot.get(m.slotId)!);
    if (states.some((s) => s.needsCheck)) {
      for (const s of states) {
        s.needsCheck = true;
        s.passedIdx.clear();
      }
      continue;
    }
    const common = [...states[0].passedIdx.keys()].filter((i) => states.every((s) => s.passedIdx.has(i)));
    for (const s of states) {
      for (const [i, text] of [...s.passedIdx]) {
        if (!common.includes(i)) {
          s.passedIdx.delete(i);
          s.rejected.push({ index: i, text, reason: "짝이 되는 칸의 같은 순번 후보가 탈락해서 함께 다시 만들어요." });
        }
      }
    }
  }

  // 3) 결과 (count 를 넘는 후보는 자른다)
  const outcomes = new Map<string, SlotOutcome>();
  for (const slot of requested) {
    const s = perSlot.get(slot.slotId)!;
    const ordered = [...s.passedIdx.entries()].sort((a, b) => a[0] - b[0]).map(([, text]) => text);
    outcomes.set(slot.slotId, {
      slot,
      passed: s.needsCheck ? [NEEDS_CHECK] : ordered.slice(0, slot.count),
      needsCheck: s.needsCheck,
      rejected: s.rejected,
      missing: s.missing,
    });
  }

  // 4) missingInfo
  const missingInfo = cleanMissingInfo(output.missingInfo ?? [], requestedIds);
  for (const [slotId, outcome] of outcomes) {
    if (outcome.needsCheck && !missingInfo.some((m) => m.slotId === slotId)) {
      missingInfo.push({ slotId, needed: MISSING_INFO_FALLBACK });
    }
  }
  return { outcomes, missingInfo, warnings };
}

/** 칸마다 모자란 후보 수 (needsCheck 칸은 0) */
export function slotDeficit(outcome: Pick<SlotOutcome, "slot" | "passed" | "needsCheck">): number {
  if (outcome.needsCheck) return 0;
  return Math.max(0, outcome.slot.count - outcome.passed.length);
}

/**
 * 다시 만들 칸 고르기: 모자란 칸 + 같은 group 의 짝 칸.
 * 짝 칸은 이미 같은 순번끼리 맞춰져 있으므로 모자란 수도 같다.
 */
export function slotsToRegenerate(outcomes: Map<string, SlotOutcome>): Array<{ slot: CopySlotConfig; count: number }> {
  const deficits = new Map<string, number>();
  for (const [slotId, o] of outcomes) {
    const d = slotDeficit(o);
    if (d > 0) deficits.set(slotId, d);
  }
  for (const [slotId, d] of [...deficits]) {
    const group = outcomes.get(slotId)!.slot.group;
    if (!group) continue;
    for (const [otherId, other] of outcomes) {
      if (other.slot.group === group && !other.needsCheck) {
        deficits.set(otherId, Math.max(d, deficits.get(otherId) ?? 0));
      }
    }
  }
  return [...outcomes.values()]
    .filter((o) => deficits.has(o.slot.slotId))
    .map((o) => ({ slot: o.slot, count: deficits.get(o.slot.slotId)! }));
}

/** 재생성 때 넣는 탈락 이유. path 는 이번 요청의 params.slots 순번 기준 */
export function landingRepairReasons(
  regen: Array<{ slot: CopySlotConfig }>,
  outcomes: Map<string, SlotOutcome>,
): RepairReason[] {
  const reasons: RepairReason[] = [];
  regen.forEach(({ slot }, newIndex) => {
    const outcome = outcomes.get(slot.slotId);
    if (!outcome) return;
    if (outcome.missing) reasons.push({ path: `slots[${newIndex}]`, rejected: "", reason: "응답에 이 칸이 빠졌어요." });
    for (const r of outcome.rejected) {
      reasons.push({ path: `slots[${newIndex}].candidates[${r.index}]`, rejected: r.text, reason: r.reason });
    }
    if (outcome.rejected.length === 0 && !outcome.missing && slotDeficit(outcome) > 0) {
      reasons.push({ path: `slots[${newIndex}]`, rejected: "", reason: "후보 수가 모자라요." });
    }
  });
  return reasons.slice(0, 60);
}

/**
 * 재생성 결과를 지금까지의 결과에 더한다. 이미 있는 후보와 같은 문구는 버린다.
 * group 칸은 같은 순번끼리 짝이므로, 한쪽이 중복이면 그 순번을 짝 모두에서 버린다.
 */
export function mergeLandingOutcomes(base: Map<string, SlotOutcome>, next: Map<string, SlotOutcome>): Map<string, SlotOutcome> {
  const merged = new Map(base);
  const handled = new Set<string>();
  for (const [slotId, n] of next) {
    if (handled.has(slotId)) continue;
    const group = n.slot.group;
    const members = group ? [...next.values()].filter((o) => o.slot.group === group) : [n];
    members.forEach((m) => handled.add(m.slot.slotId));
    const anyNeedsCheck = members.some((m) => m.needsCheck);
    if (anyNeedsCheck) {
      for (const m of members) {
        const prev = base.get(m.slot.slotId);
        // 이미 통과한 후보가 있으면 그대로 두고, 없으면 "(확인 필요)"로
        if (prev && prev.passed.length > 0 && !prev.needsCheck) continue;
        merged.set(m.slot.slotId, { ...m, passed: [NEEDS_CHECK], needsCheck: true });
      }
      continue;
    }
    const length = Math.min(...members.map((m) => m.passed.length));
    const keep: number[] = [];
    for (let i = 0; i < length; i += 1) {
      const dup = members.some((m) => {
        const prev = base.get(m.slot.slotId)?.passed ?? [];
        return prev.some((p) => normalizeForCompare(p) === normalizeForCompare(m.passed[i]));
      });
      if (!dup) keep.push(i);
    }
    for (const m of members) {
      const prev = base.get(m.slot.slotId);
      const prevPassed = prev && !prev.needsCheck ? prev.passed : [];
      const added = keep.map((i) => m.passed[i]);
      merged.set(m.slot.slotId, {
        slot: prev?.slot ?? m.slot,
        passed: [...prevPassed, ...added].slice(0, (prev?.slot ?? m.slot).count),
        needsCheck: false,
        rejected: m.rejected,
        missing: false,
      });
    }
  }
  return merged;
}

// ─────────────────────────────────────────────────────────────
// P2 칸 하나 다시 만들기
// ─────────────────────────────────────────────────────────────

export interface SlotRound {
  passed: string[];
  /** 랜딩 칸에서 후보가 "(확인 필요)" 하나뿐이고 missingInfo 가 있으면 개수 위반으로 보지 않는다 */
  needsCheckOnly: boolean;
  rejected: RejectedCandidate[];
  missingInfo: string[];
  notApplied: string;
  warnings: ServerCheckFinding[];
}

export function evaluateSlotRound(
  output: P2Output,
  params: P2Params,
  ctx: CheckShopContext,
  currentText: string,
): SlotRound {
  const isBanner = params.surface === "banner";
  const verdicts = checkCandidates(
    output.candidates ?? [],
    ctx,
    (i) => (isBanner ? bannerRules(params.slot, `${params.slot.slotId}[${i}]`) : landingRules(params.slot, `${params.slot.slotId}[${i}]`)),
    { currentText },
  );
  const rejected = verdicts.filter((v) => !v.ok).map((v) => ({ index: v.index, text: v.text, reason: rejectReason(v.findings) }));
  const okReal = verdicts.filter((v) => v.ok && !v.needsCheck);
  const okNeedsCheck = verdicts.filter((v) => v.ok && v.needsCheck);
  const missingInfo = (output.missingInfo ?? [])
    .map((m) => stripControlChars(m ?? "", { keepNewlines: false }).trim().slice(0, 200))
    .filter(Boolean);
  const needsCheckOnly = !isBanner && okReal.length === 0 && okNeedsCheck.length > 0 && missingInfo.length > 0;
  if (!needsCheckOnly) {
    for (const v of okNeedsCheck) rejected.push({ index: v.index, text: v.text, reason: "\"(확인 필요)\"를 쓰려면 원장님이 입력할 정보(missingInfo)를 함께 적어야 해요." });
  }
  return {
    passed: needsCheckOnly ? [NEEDS_CHECK] : okReal.map((v) => v.text).slice(0, params.count),
    needsCheckOnly,
    rejected,
    missingInfo,
    notApplied: stripControlChars(output.notApplied ?? "", { keepNewlines: false }).trim().slice(0, 300),
    warnings: warningsOf(verdicts),
  };
}

export function slotRepairReasons(round: SlotRound, deficit: number): RepairReason[] {
  const reasons = round.rejected.map((r) => ({ path: `candidates[${r.index}]`, rejected: r.text, reason: r.reason }));
  if (reasons.length === 0 && deficit > 0) reasons.push({ path: "candidates", rejected: "", reason: "후보 수가 모자라요." });
  return reasons;
}
