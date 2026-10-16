import type { P6Idea, P6Output, RepairReason, ServerCheckFinding } from "@/lib/ai/types";
import { checkCopy, type CheckShopContext, type CopyRules } from "../copy";
import { REVIEW_CONDITION_TERMS } from "../lists";
import { findTerm } from "../claims";
import { tidySpaces } from "../format";
import { normalizeForCompare, stripControlChars } from "../text";

/**
 * 이벤트 아이디어 제안(P6) 검사. engine-prompts.md "P6 서버에서 확인할 것".
 * - ideas 정확히 3개, 세 안의 benefitType 과 target 이 모두 같으면 경고
 * - name·promoLine·conditionDraft 에 숫자 없음 (calendar 의 기념일 이름에 든 숫자만 허용 → 검사 재료에 넣어 둠)
 * - ownerDecides 에 숫자가 있으면 경고, 비어 있으면 안 됨
 * - name 15자, promoLine 25자 이하
 * - 리뷰·후기 작성 조건이 있으면 그 안을 지우고 재생성
 * - linkedMenuIds 는 실제 메뉴 id 만
 */

export const P6_LIMITS = { ideas: 3, name: 15, promoLine: 25, conditionDraft: 200, target: 100, timingReason: 300 } as const;

export interface EventIdeasEvaluation {
  draft: P6Output;
  repairs: RepairReason[];
  /** 통과한 안이 3개보다 적음 */
  fatal: boolean;
  warnings: ServerCheckFinding[];
}

function clean(text: string, max: number): string {
  return tidySpaces(stripControlChars(text ?? "", { keepNewlines: false })).slice(0, max);
}

export function evaluateEventIdeas(output: P6Output, ctx: CheckShopContext): EventIdeasEvaluation {
  const repairs: RepairReason[] = [];
  const warnings: ServerCheckFinding[] = [];
  const menuIds = new Set(ctx.data.menus.map((m) => m.id));
  const valid: P6Idea[] = [];

  (output.ideas ?? []).forEach((idea, i) => {
    const prefix = `ideas[${i}]`;
    let ok = true;
    const field = (name: string, raw: string, rules: Omit<CopyRules, "path">) => {
      const path = `${prefix}.${name}`;
      const r = checkCopy(raw ?? "", ctx, { ...rules, path });
      warnings.push(...r.findings.filter((f) => f.action === "warn"));
      for (const f of r.findings.filter((x) => x.action === "remove")) {
        repairs.push({ path, rejected: r.text, reason: f.reason });
        ok = false;
      }
      return r.text;
    };
    const name = field("name", idea.name, { maxChars: P6_LIMITS.name, offerAllowed: true, needsCheck: "forbid" });
    const promoLine = field("promoLine", idea.promoLine, { maxChars: P6_LIMITS.promoLine, offerAllowed: true, needsCheck: "forbid" });
    const conditionDraft = field("conditionDraft", idea.conditionDraft, {
      maxChars: P6_LIMITS.conditionDraft,
      offerAllowed: true,
      needsCheck: "forbid",
      bookingRoute: true,
    });
    for (const [key, text] of [
      ["conditionDraft", conditionDraft],
      ["promoLine", promoLine],
    ] as const) {
      const review = findTerm(text, REVIEW_CONDITION_TERMS);
      if (review) {
        repairs.push({ path: `${prefix}.${key}`, rejected: text, reason: "리뷰·후기 작성을 조건으로 하는 안은 낼 수 없어요." });
        ok = false;
      }
    }
    const ownerDecides = (idea.ownerDecides ?? []).map((d) => clean(d, 200)).filter(Boolean).slice(0, 10);
    if (ownerDecides.length === 0) {
      repairs.push({ path: `${prefix}.ownerDecides`, rejected: "", reason: "원장님이 정할 항목(ownerDecides)이 비어 있어요." });
      ok = false;
    }
    ownerDecides.forEach((d, k) => {
      if (/[\p{Nd}%％]/u.test(d)) {
        warnings.push({ path: `${prefix}.ownerDecides[${k}]`, kind: "number", action: "warn", text: d, reason: "원장님이 정할 항목에 숫자가 있어요." });
      }
    });
    const linkedMenuIds = (idea.linkedMenuIds ?? []).filter((id) => {
      if (menuIds.has(id)) return true;
      warnings.push({ path: `${prefix}.linkedMenuIds`, kind: "placeholder", action: "warn", text: id, reason: "없는 메뉴 id 라서 뺐어요." });
      return false;
    });
    if (ok) {
      valid.push({
        name,
        target: clean(idea.target, P6_LIMITS.target),
        benefitType: idea.benefitType,
        linkedMenuIds: [...new Set(linkedMenuIds)],
        conditionDraft,
        ownerDecides,
        promoLine,
        timingReason: clean(idea.timingReason, P6_LIMITS.timingReason),
      });
    }
  });

  const ideas = valid.slice(0, P6_LIMITS.ideas);
  if (ideas.length < P6_LIMITS.ideas) {
    repairs.push({ path: "ideas", rejected: "", reason: `이벤트 안이 정확히 ${P6_LIMITS.ideas}개여야 해요 (통과 ${ideas.length}개).` });
  }
  if (ideas.length === P6_LIMITS.ideas) {
    const sameType = ideas.every((x) => x.benefitType === ideas[0].benefitType);
    const sameTarget = ideas.every((x) => normalizeForCompare(x.target) === normalizeForCompare(ideas[0].target));
    if (sameType && sameTarget) {
      warnings.push({ path: "ideas", kind: "duplicate", action: "warn", text: "", reason: "세 안의 혜택 종류와 대상이 모두 같아요." });
    }
  }
  return {
    draft: { ideas, notApplied: clean(output.notApplied, 300) },
    repairs,
    fatal: ideas.length < P6_LIMITS.ideas,
    warnings,
  };
}
