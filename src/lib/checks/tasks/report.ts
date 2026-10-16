import type { P8DoneSummary, P8Output, P8Params, RepairReason, ServerCheckFinding } from "@/lib/ai/types";
import { CAUSAL_TERMS } from "../lists";
import { findTerm } from "../claims";
import { countEmoji, hasMarkdown, tidySpaces } from "../format";
import { extractNumberWithUnit } from "../numbers";
import { compactLower, graphemeLength, splitSentences, stripControlChars } from "../text";

/**
 * 월간 리포트(P8) 검사. engine-prompts.md "P8 서버에서 확인할 것".
 * - kakaoMessage 의 숫자는 "숫자+바로 뒤 단어"로 뽑아 입력(params, done_summary, manager_notes, owner_numbers)과 대조
 *   done_summary.counts 의 숫자는 항목 이름표와 같은 문장에 쓰였는지까지 본다
 * - numbersUsed 와 kakaoMessage 의 숫자가 서로 맞는지
 * - 600자 이하, 마크다운·이모지 없음, 제안 정확히 3개, title 25자 이하, 제안에는 숫자 없음
 * - "덕분에", "효과로", "때문에 늘" 같은 인과 단정 → 경고
 */

export const P8_LIMITS = { kakao: 600, suggestions: 3, title: 25 } as const;

/** done_summary.counts 항목 이름표 (같은 문장에 있어야 그 숫자를 쓸 수 있다) */
export const COUNT_LABELS: Record<keyof P8DoneSummary["counts"], string[]> = {
  instagramPosts: ["인스타그램 게시물", "인스타그램", "인스타 게시물", "게시물"],
  banners: ["배너"],
  placeNews: ["플레이스 소식", "소식"],
  landingUpdates: ["페이지 수정", "페이지"],
};

export interface ReportInputs {
  doneSummary: P8DoneSummary;
  managerNotes: string;
  ownerNumbers: string;
}

export interface ReportEvaluation {
  draft: P8Output;
  repairs: RepairReason[];
  fatal: boolean;
  warnings: ServerCheckFinding[];
}

function sentenceAt(text: string, index: number): string {
  const sentences = splitSentences(text);
  let offset = 0;
  for (const s of sentences) {
    const at = text.indexOf(s, offset);
    if (at <= index && index < at + s.length) return s;
    offset = at + s.length;
  }
  return text;
}

/** 이 숫자(+단위)를 입력에서 근거로 찾을 수 있는지 */
export function numberIsSupported(
  token: { number: string; unit: string; index: number },
  message: string,
  params: P8Params,
  inputs: ReportInputs,
): boolean {
  const n = String(Number(token.number));
  // 1) 매니저 메모·원장님이 알려 준 숫자에 같은 "숫자+단어"가 있음
  for (const source of [inputs.managerNotes, inputs.ownerNumbers]) {
    for (const t of extractNumberWithUnit(source)) {
      if (String(Number(t.number)) === n && (t.unit === token.unit || !token.unit || !t.unit)) return true;
    }
  }
  // 2) params 의 연·월 (예: "10월")
  const [year, month] = params.yearMonth.split("-").map(Number);
  if ((token.unit === "년" && Number(n) === year) || (token.unit === "월" && Number(n) === month)) return true;
  // 3) done_summary.counts: 같은 문장에 그 항목 이름표가 있어야 한다
  const sentence = sentenceAt(message, token.index);
  for (const [key, labels] of Object.entries(COUNT_LABELS) as Array<[keyof P8DoneSummary["counts"], string[]]>) {
    if (String(inputs.doneSummary.counts[key]) === n && labels.some((label) => compactLower(sentence).includes(compactLower(label)))) {
      return true;
    }
  }
  return false;
}

export function evaluateMonthlyReport(output: P8Output, params: P8Params, inputs: ReportInputs): ReportEvaluation {
  const repairs: RepairReason[] = [];
  const warnings: ServerCheckFinding[] = [];
  const message = tidySpaces(stripControlChars(output.kakaoMessage ?? ""));

  if (!message) repairs.push({ path: "kakaoMessage", rejected: "", reason: "카톡 글이 비어 있어요." });
  if (graphemeLength(message) > P8_LIMITS.kakao) {
    repairs.push({ path: "kakaoMessage", rejected: "", reason: `카톡 글이 ${P8_LIMITS.kakao}자를 넘어요 (${graphemeLength(message)}자).` });
  }
  if (hasMarkdown(message) || countEmoji(message) > 0) {
    repairs.push({ path: "kakaoMessage", rejected: "", reason: "카톡 글에는 마크다운·이모지·표를 쓰지 않아요." });
  }

  // 숫자 대조
  const tokens = extractNumberWithUnit(message);
  for (const token of tokens) {
    if (!numberIsSupported(token, message, params, inputs)) {
      repairs.push({ path: "kakaoMessage", rejected: token.raw, reason: `입력에 없는 숫자(${token.raw})예요. 숫자를 더하거나 나눠 새로 만들지 않아요.` });
    }
  }
  // numbersUsed 와 서로 맞는지
  const numbersUsed = (output.numbersUsed ?? []).map((n) => tidySpaces(n)).filter(Boolean).slice(0, 30);
  const compactMessage = compactLower(message);
  for (const used of numbersUsed) {
    if (!/[\p{Nd}]/u.test(used) || !compactMessage.includes(compactLower(used))) {
      repairs.push({ path: "numbersUsed", rejected: used, reason: "numbersUsed 에 카톡 글에 없는 숫자가 있어요." });
    }
  }
  for (const token of tokens) {
    if (!numbersUsed.some((used) => compactLower(used).includes(compactLower(token.raw)) || compactLower(used) === token.number)) {
      repairs.push({ path: "numbersUsed", rejected: token.raw, reason: `카톡 글의 숫자(${token.raw})가 numbersUsed 에 없어요.` });
    }
  }

  // 다음 달 제안: 정확히 3개, 숫자 없음, title 25자 이하
  const suggestions = (output.nextMonthSuggestions ?? []).slice(0, P8_LIMITS.suggestions).map((s, i) => {
    const item = {
      title: tidySpaces(stripControlChars(s.title ?? "", { keepNewlines: false })),
      why: tidySpaces(stripControlChars(s.why ?? "", { keepNewlines: false })).slice(0, 400),
      ownerAction: tidySpaces(stripControlChars(s.ownerAction ?? "", { keepNewlines: false })).slice(0, 300),
    };
    for (const [key, text] of Object.entries(item)) {
      if (/[\p{Nd}%％]/u.test(text)) repairs.push({ path: `nextMonthSuggestions[${i}].${key}`, rejected: text, reason: "다음 달 제안에는 숫자를 쓰지 않아요." });
    }
    if (!item.title || graphemeLength(item.title) > P8_LIMITS.title) {
      repairs.push({ path: `nextMonthSuggestions[${i}].title`, rejected: item.title, reason: `제안 제목은 ${P8_LIMITS.title}자 이하로 써야 해요.` });
    }
    return item;
  });
  if (suggestions.length < P8_LIMITS.suggestions) {
    repairs.push({ path: "nextMonthSuggestions", rejected: "", reason: `다음 달 제안은 정확히 ${P8_LIMITS.suggestions}개여야 해요.` });
  }

  const causal = findTerm(message, CAUSAL_TERMS);
  if (causal) {
    warnings.push({ path: "kakaoMessage", kind: "bannedClaim", action: "warn", text: causal.term, reason: `성과의 원인을 단정하는 표현이 있어요(${causal.term}). 보내기 전에 확인해 주세요.` });
  }

  return {
    draft: { kakaoMessage: message, nextMonthSuggestions: suggestions, numbersUsed },
    repairs: repairs.slice(0, 40),
    fatal: repairs.length > 0,
    warnings,
  };
}
