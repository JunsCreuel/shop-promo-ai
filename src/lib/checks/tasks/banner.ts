import type { BannerSize } from "@/lib/types";
import type { CopySlotConfig, P3Output, P3Params, P3_1Output, P3_1Params, RepairReason, ServerCheckFinding } from "@/lib/ai/types";
import { checkCandidates, rejectReason, warningsOf } from "../candidates";
import { findAvoidWord, findBannedClaim } from "../claims";
import type { CheckShopContext } from "../copy";
import { countEmoji, flattenNewlines, hasMarkdown, tidySpaces } from "../format";
import { findContact } from "../leaks";
import { RESTRICTION_TERMS } from "../lists";
import { extractNumberTokens, sameNumberMultiset } from "../numbers";
import { compactLower, graphemeLength, normalizeForCompare } from "../text";
import { bannerRules, type RejectedCandidate } from "./landing";

/**
 * 배너 문구(P3)와 이벤트 조건 줄 줄이기(P3-1) 검사.
 * engine-prompts.md "P3·P3-1 서버에서 확인할 것", "자동 재생성 규칙 · P3".
 */

export interface BannerSlotOutcome {
  slotId: string;
  /** 크기별 칸 설정 */
  configs: Partial<Record<BannerSize, CopySlotConfig>>;
  /** 크기별 통과 후보. 같은 순번 = 크기만 다른 같은 메시지 */
  passed: Partial<Record<BannerSize, string[]>>;
  rejected: Array<RejectedCandidate & { size: BannerSize }>;
  missing: boolean;
  count: number;
}

export interface BannerRound {
  outcomes: Map<string, BannerSlotOutcome>;
  recommendedPhotoId: string;
  notApplied: string;
  warnings: ServerCheckFinding[];
}

/** 두 글이 정규화 후 2자 이상 겹치는 말을 공유하는지 */
export function shareKeyword(a: string, b: string): boolean {
  const x = normalizeForCompare(a);
  const y = normalizeForCompare(b);
  for (let i = 0; i + 2 <= x.length; i += 1) {
    if (y.includes(x.slice(i, i + 2))) return true;
  }
  return false;
}

function requestedSizes(params: P3Params): BannerSize[] {
  return params.sizes.map((s) => s.size);
}

/** P3 응답 하나를 검사한다. 한 크기에서 탈락한 순번은 세 크기 모두에서 버린다. */
export function evaluateBannerRound(output: P3Output, params: P3Params, ctx: CheckShopContext): BannerRound {
  const warnings: ServerCheckFinding[] = [];
  const sizes = requestedSizes(params);
  const outBySize = new Map<BannerSize, Map<string, string[]>>();
  for (const entry of output.sizes ?? []) {
    if (!sizes.includes(entry.size) || outBySize.has(entry.size)) continue;
    const slots = new Map<string, string[]>();
    for (const s of entry.slots ?? []) if (!slots.has(s.slotId)) slots.set(s.slotId, s.candidates ?? []);
    outBySize.set(entry.size, slots);
  }

  const slotIds: string[] = [];
  for (const s of params.sizes) for (const slot of s.slots) if (!slotIds.includes(slot.slotId)) slotIds.push(slot.slotId);

  const outcomes = new Map<string, BannerSlotOutcome>();
  for (const slotId of slotIds) {
    const configs: Partial<Record<BannerSize, CopySlotConfig>> = {};
    for (const s of params.sizes) {
      const config = s.slots.find((slot) => slot.slotId === slotId);
      if (config) configs[s.size] = config;
    }
    const slotSizes = sizes.filter((size) => configs[size]);
    const count = Math.max(...slotSizes.map((size) => configs[size]!.count));
    const rejected: BannerSlotOutcome["rejected"] = [];
    const okBySize = new Map<BannerSize, Map<number, string>>();
    let missing = false;
    for (const size of slotSizes) {
      const raw = outBySize.get(size)?.get(slotId);
      if (raw === undefined) missing = true;
      const verdicts = checkCandidates(raw ?? [], ctx, (i) => bannerRules(configs[size]!, `sizes[${size}].${slotId}[${i}]`));
      warnings.push(...warningsOf(verdicts));
      const ok = new Map<number, string>();
      for (const v of verdicts) {
        if (v.ok) ok.set(v.index, v.text);
        else rejected.push({ size, index: v.index, text: v.text, reason: rejectReason(v.findings) });
      }
      okBySize.set(size, ok);
    }
    // 세 크기 모두 통과한 순번만 남긴다
    const first = okBySize.get(slotSizes[0]) ?? new Map<number, string>();
    const common = [...first.keys()].filter((i) => slotSizes.every((size) => okBySize.get(size)?.has(i))).sort((a, b) => a - b);
    for (const size of slotSizes) {
      for (const [i, text] of okBySize.get(size) ?? []) {
        if (!common.includes(i)) {
          rejected.push({ size, index: i, text, reason: "다른 크기의 같은 순번 후보가 탈락해서 세 크기를 함께 다시 만들어요." });
        }
      }
    }
    const kept = common.slice(0, count);
    const passed: Partial<Record<BannerSize, string[]>> = {};
    for (const size of slotSizes) passed[size] = kept.map((i) => okBySize.get(size)!.get(i)!);
    // 같은 순번 후보가 크기 사이에 핵심 단어를 공유하는지 (경고만)
    kept.forEach((_, k) => {
      const texts = slotSizes.map((size) => passed[size]![k]);
      if (texts.length > 1 && !texts.every((t) => shareKeyword(texts[0], t))) {
        warnings.push({
          path: `${slotId}[${k}]`,
          kind: "format",
          action: "warn",
          text: texts.join(" / "),
          reason: "크기마다 핵심 단어가 달라 같은 세트로 보이지 않을 수 있어요.",
        });
      }
    });
    outcomes.set(slotId, { slotId, configs, passed, rejected, missing, count });
  }

  // 추천 사진 id 는 빈 문자열이거나 가게 사진 id 여야 한다
  let recommendedPhotoId = (output.recommendedPhotoId ?? "").trim();
  if (recommendedPhotoId && !ctx.data.photos.some((p) => p.id === recommendedPhotoId)) {
    warnings.push({ path: "recommendedPhotoId", kind: "placeholder", action: "warn", text: recommendedPhotoId, reason: "없는 사진 id 라서 비웠어요." });
    recommendedPhotoId = "";
  }
  return { outcomes, recommendedPhotoId, notApplied: tidySpaces(output.notApplied ?? "").slice(0, 300), warnings };
}

export function bannerDeficit(outcome: BannerSlotOutcome): number {
  const lengths = Object.values(outcome.passed).map((list) => list?.length ?? 0);
  return Math.max(0, outcome.count - Math.min(...lengths));
}

/** 다시 만들 칸만 남긴 params.sizes (count 는 모자란 수) */
export function bannerRegenParams(params: P3Params, outcomes: Map<string, BannerSlotOutcome>): P3Params | null {
  const deficits = new Map<string, number>();
  for (const [slotId, o] of outcomes) {
    const d = bannerDeficit(o);
    if (d > 0) deficits.set(slotId, d);
  }
  if (deficits.size === 0) return null;
  return {
    ...params,
    sizes: params.sizes.map((s) => ({
      size: s.size,
      slots: s.slots.filter((slot) => deficits.has(slot.slotId)).map((slot) => ({ ...slot, count: deficits.get(slot.slotId)! })),
    })),
  };
}

/** 같은 배너의 다른 칸 통과 문구 (<locked_copy>) */
export function bannerLockedCopy(outcomes: Map<string, BannerSlotOutcome>, exclude: Set<string>) {
  const locked: Array<{ size: BannerSize; slotId: string; text: string }> = [];
  for (const [slotId, o] of outcomes) {
    if (exclude.has(slotId)) continue;
    for (const [size, list] of Object.entries(o.passed) as Array<[BannerSize, string[]]>) {
      if (list[0]) locked.push({ size, slotId, text: list[0] });
    }
  }
  return locked;
}

export function bannerRepairReasons(regen: P3Params, outcomes: Map<string, BannerSlotOutcome>): RepairReason[] {
  const reasons: RepairReason[] = [];
  regen.sizes.forEach((s, sizeIndex) => {
    s.slots.forEach((slot, slotIndex) => {
      const o = outcomes.get(slot.slotId);
      if (!o) return;
      if (o.missing) reasons.push({ path: `sizes[${sizeIndex}].slots[${slotIndex}]`, rejected: "", reason: "응답에 이 칸이 빠졌어요." });
      for (const r of o.rejected.filter((x) => x.size === s.size)) {
        reasons.push({ path: `sizes[${sizeIndex}].slots[${slotIndex}].candidates[${r.index}]`, rejected: r.text, reason: r.reason });
      }
    });
  });
  return reasons.slice(0, 60);
}

/** 재생성 결과를 더한다. 이미 있는 후보와 같은 문구가 한 크기라도 있으면 그 순번을 모든 크기에서 버린다. */
export function mergeBannerOutcomes(base: Map<string, BannerSlotOutcome>, next: Map<string, BannerSlotOutcome>): Map<string, BannerSlotOutcome> {
  const merged = new Map(base);
  for (const [slotId, n] of next) {
    const prev = base.get(slotId);
    if (!prev) {
      merged.set(slotId, n);
      continue;
    }
    const sizes = Object.keys(prev.configs) as BannerSize[];
    const length = Math.min(...sizes.map((size) => n.passed[size]?.length ?? 0));
    const keep: number[] = [];
    for (let i = 0; i < length; i += 1) {
      const dup = sizes.some((size) =>
        (prev.passed[size] ?? []).some((p) => normalizeForCompare(p) === normalizeForCompare(n.passed[size]![i])),
      );
      if (!dup) keep.push(i);
    }
    const passed: Partial<Record<BannerSize, string[]>> = {};
    const base0 = Math.min(...sizes.map((size) => prev.passed[size]?.length ?? 0));
    for (const size of sizes) {
      passed[size] = [...(prev.passed[size] ?? []).slice(0, base0), ...keep.map((i) => n.passed[size]![i])].slice(0, prev.count);
    }
    merged.set(slotId, { ...prev, passed, rejected: n.rejected, missing: false });
  }
  return merged;
}

/** 검사를 통과한 결과를 P3 출력 모양으로 */
export function bannerOutputOf(params: P3Params, round: Pick<BannerRound, "outcomes" | "recommendedPhotoId" | "notApplied">): P3Output {
  return {
    sizes: params.sizes.map((s) => ({
      size: s.size,
      slots: s.slots.map((slot) => ({ slotId: slot.slotId, candidates: round.outcomes.get(slot.slotId)?.passed[s.size] ?? [] })),
    })),
    recommendedPhotoId: round.recommendedPhotoId,
    notApplied: round.notApplied,
  };
}

// ─────────────────────────────────────────────────────────────
// P3-1 이벤트 조건 줄 줄이기
// ─────────────────────────────────────────────────────────────

export interface ConditionsVersionVerdict {
  size: BannerSize;
  ok: boolean;
  text: string;
  reason: string;
}

/**
 * 줄인 조건 하나 검사 (P3-1, 다른 모듈이 원장님 확인 뒤 저장할 때도 다시 쓸 수 있다).
 * - 공통 숫자·자리표시자 검사 대신 숫자 대조: 원문의 숫자 토큰과 개수까지 같아야 한다 (순서 무관)
 * - 금지어(avoidWords), 의료·최상급, 연락처·링크 검사
 * - 원문에 있던 제한어(첫 방문, 신규, 중복, 불가, 한정, 선착순, 예약, 현장 결제 등)가 남아 있어야 한다
 * - keptAllConditions 가 true 면 글자 수가 maxChars 이하 (false 면 글자 수로 지우지 않음 → "저장 제안 안 함")
 */
export function checkConditionsShort(
  conditions: string,
  version: { size: BannerSize; text: string; keptAllConditions: boolean },
  maxChars: number,
  ctx: CheckShopContext,
): ConditionsVersionVerdict {
  const text = flattenNewlines(tidySpaces(version.text ?? ""));
  const fail = (reason: string) => ({ size: version.size, ok: false, text, reason });
  if (!text) return fail("비어 있어요.");
  if (!sameNumberMultiset(extractNumberTokens(conditions), extractNumberTokens(text))) {
    return fail("원문에 있는 숫자와 달라요. 숫자는 바꾸거나 빼지 않고 그대로 옮겨야 해요.");
  }
  const avoid = findAvoidWord(text, ctx.data.avoidWords);
  if (avoid) return fail(`원장님이 쓰지 않기로 한 말이 들어 있어요(${avoid}).`);
  const banned = findBannedClaim(text, ctx.exemptNames);
  if (banned && !compactLower(conditions).includes(compactLower(banned.term))) return fail(`${banned.label}이 들어 있어요(${banned.term}).`);
  const contact = findContact(text);
  if (contact) return fail(`연락처나 링크(${contact})는 넣지 않아요.`);
  if (hasMarkdown(text) || countEmoji(text) > 0) return fail("기호 장식이나 이모지는 쓸 수 없어요.");
  const original = compactLower(conditions);
  const shortened = compactLower(text);
  const lost = RESTRICTION_TERMS.map(compactLower).filter((term) => original.includes(term) && !shortened.includes(term));
  if (lost.length > 0) return fail(`원문의 제한 조건(${lost.join(", ")})이 빠졌어요.`);
  if (version.keptAllConditions && graphemeLength(text) > maxChars) {
    return fail(`글자 수가 ${maxChars}자를 넘어요 (${graphemeLength(text)}자).`);
  }
  return { size: version.size, ok: true, text, reason: "" };
}

export interface ConditionsRound {
  versions: Map<BannerSize, P3_1Output["versions"][number]>;
  rejected: Array<{ size: BannerSize; text: string; reason: string }>;
  missingSizes: BannerSize[];
}

export function evaluateConditionsRound(output: P3_1Output, params: P3_1Params, conditions: string, ctx: CheckShopContext): ConditionsRound {
  const versions = new Map<BannerSize, P3_1Output["versions"][number]>();
  const rejected: ConditionsRound["rejected"] = [];
  for (const v of output.versions ?? []) {
    const requested = params.sizes.find((s) => s.size === v.size);
    if (!requested || versions.has(v.size)) continue;
    const verdict = checkConditionsShort(conditions, v, requested.maxChars, ctx);
    if (!verdict.ok) {
      rejected.push({ size: v.size, text: verdict.text, reason: verdict.reason });
      continue;
    }
    versions.set(v.size, {
      size: v.size,
      text: verdict.text,
      keptAllConditions: v.keptAllConditions,
      droppedParts: (v.droppedParts ?? []).map((p) => tidySpaces(p)).filter(Boolean).slice(0, 20),
    });
  }
  const missingSizes = params.sizes.map((s) => s.size).filter((size) => !versions.has(size));
  return { versions, rejected, missingSizes };
}
