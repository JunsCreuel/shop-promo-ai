import type { P10Output, P10Params, RepairReason, ServerCheckFinding } from "@/lib/ai/types";
import { checkCandidates, rejectReason, warningsOf } from "../candidates";
import type { CheckShopContext } from "../copy";
import { tidySpaces } from "../format";
import { sliceGraphemes, stripControlChars } from "../text";

/**
 * 리뷰 답글 초안(P10) 검사. engine-prompts.md "P10 서버에서 확인할 것".
 * - 후보 수가 count 와 같은지, 각 maxChars 이하
 * - 공통 코드 검사(숫자, 금지어, 의료·최상급·가격 수준, 자리표시자, 연락처·링크, "(확인 필요)"), offerAllowed 는 모두 false
 * - 보상·대가 표현(할인, 무료, 환불, 보상, 적립, 서비스로 드릴게요)이 있으면 그 후보를 지운다
 */

export interface ReviewReplyEvaluation {
  draft: P10Output;
  repairs: RepairReason[];
  /** 통과한 후보가 하나도 없음 */
  fatal: boolean;
  /** 후보가 count 보다 모자람 (재생성 대상) */
  short: boolean;
  warnings: ServerCheckFinding[];
}

export function evaluateReviewReply(output: P10Output, params: P10Params, ctx: CheckShopContext): ReviewReplyEvaluation {
  const verdicts = checkCandidates(output.candidates ?? [], ctx, (i) => ({
    path: `candidates[${i}]`,
    maxChars: params.maxChars,
    offerAllowed: false,
    needsCheck: "forbid",
    compensation: true,
  }));
  const passed = verdicts.filter((v) => v.ok).map((v) => v.text).slice(0, params.count);
  const repairs: RepairReason[] = verdicts
    .filter((v) => !v.ok)
    .map((v) => ({ path: `candidates[${v.index}]`, rejected: v.text, reason: rejectReason(v.findings) }));
  if (passed.length < params.count) {
    repairs.push({ path: "candidates", rejected: "", reason: `답글 후보가 ${params.count}개보다 모자라요.` });
  }
  return {
    draft: {
      sentiment: output.sentiment,
      candidates: passed,
      ownerNote: tidySpaces(stripControlChars(output.ownerNote ?? "", { keepNewlines: false })).slice(0, 200),
      notApplied: tidySpaces(stripControlChars(output.notApplied ?? "", { keepNewlines: false })).slice(0, 300),
    },
    repairs,
    fatal: passed.length === 0,
    short: passed.length < params.count,
    warnings: warningsOf(verdicts),
  };
}

/**
 * 리뷰 원문에서 개인정보 모양을 지운다 (engine-prompts.md "P10 입력 변수 · review_text").
 * 전화번호·이메일·@아이디·"김민지님" 같은 이름+님·별표로 가린 닉네임을 지우고 1,000자로 자른다.
 */
export function scrubReviewText(raw: string, maxChars = 1000): string {
  const keepTitles = /^(원장|선생|실장|대표|관리사|고객|손님|팀장|매니저|부원장)님$/;
  const scrubbed = stripControlChars(raw)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z.]{2,}/g, "(이메일)")
    .replace(/(?<!\d)(?:0\d{1,2}|1\d{3})[-.\s)]*\d{3,4}[-.\s]*\d{4}(?!\d)/g, "(전화번호)")
    .replace(/(?:^|(?<=\s))@[A-Za-z0-9_.]{2,}/g, "(아이디)")
    .replace(/\S*\*{2,}\S*/g, "(닉네임)")
    .replace(/(?<![가-힣])[가-힣]{2,4}님/g, (word) => (keepTitles.test(word) ? word : "고객님"))
    .trim();
  return sliceGraphemes(scrubbed, maxChars);
}
