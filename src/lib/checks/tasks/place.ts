import type { P5IntroOutput, P5IntroParams, P5NewsOutput, P5NewsParams, RepairReason, ServerCheckFinding } from "@/lib/ai/types";
import { checkCopy, type CheckShopContext, type CopyRules } from "../copy";
import { tidySpaces } from "../format";
import { compactLower, countOccurrences, splitSentences, stripControlChars } from "../text";

/**
 * 네이버 플레이스 글(P5) 검사. engine-prompts.md "P5 서버에서 확인할 것".
 * offerAllowed: intro 는 모두 false, news 는 newsTopic 이 event 일 때만 title·body 가 true.
 */

/** 같은 키워드는 글 전체에서 3번 이하 */
export const KEYWORD_MAX_REPEAT = 3;
/** news body 최소 글자 수 (지시값 200 에 여유를 둔 서버 검사값) */
export const NEWS_BODY_MIN = 150;

export interface PlaceEvaluation<T> {
  draft: T;
  repairs: RepairReason[];
  /** 마지막 회차에도 남으면 저장하지 않는 문제 */
  fatal: boolean;
  warnings: ServerCheckFinding[];
}

function cleanList(list: string[], max = 10): string[] {
  return (list ?? []).map((m) => stripControlChars(m ?? "", { keepNewlines: false }).trim().slice(0, 200)).filter(Boolean).slice(0, max);
}

function makeField(ctx: CheckShopContext, repairs: RepairReason[], warnings: ServerCheckFinding[]) {
  return (path: string, raw: string, rules: Omit<CopyRules, "path">) => {
    const r = checkCopy(raw ?? "", ctx, { ...rules, path });
    warnings.push(...r.findings.filter((f) => f.action === "warn"));
    const removes = r.findings.filter((f) => f.action === "remove");
    for (const f of removes) repairs.push({ path, rejected: r.text, reason: f.reason });
    return { ok: removes.length === 0, text: r.text };
  };
}

/** keywordsUsed 가 본문에 실제로 있는지, 3번 이하인지, 동네명+업종 덩어리가 반복되는지 (모두 경고) */
function checkKeywords(text: string, keywords: string[], ctx: CheckShopContext, warnings: ServerCheckFinding[]): string[] {
  const compact = compactLower(text);
  const used: string[] = [];
  for (const keyword of keywords) {
    const k = compactLower(keyword);
    if (!k) continue;
    const count = countOccurrences(compact, k);
    if (count === 0) {
      warnings.push({ path: "keywordsUsed", kind: "count", action: "warn", text: keyword, reason: `본문에 없는 키워드라 뺐어요(${keyword}).` });
      continue;
    }
    if (count > KEYWORD_MAX_REPEAT) {
      warnings.push({ path: "keywordsUsed", kind: "duplicate", action: "warn", text: keyword, reason: `같은 키워드가 ${count}번 나와요(${keyword}). 3번 이하를 권해요.` });
    }
    used.push(keyword);
  }
  const { neighborhood } = ctx.data.region;
  const chunk = compactLower(`${neighborhood}${ctx.data.category}`);
  if (neighborhood && ctx.data.category && countOccurrences(compact, chunk) >= 2) {
    warnings.push({ path: "body", kind: "duplicate", action: "warn", text: chunk, reason: "동네 이름과 업종을 붙여 쓴 말이 여러 번 나와요." });
  }
  return used;
}

export function evaluatePlaceIntro(output: P5IntroOutput, params: P5IntroParams, ctx: CheckShopContext): PlaceEvaluation<P5IntroOutput> {
  const repairs: RepairReason[] = [];
  const warnings: ServerCheckFinding[] = [];
  const field = makeField(ctx, repairs, warnings);
  const intro = field("introText", output.introText, {
    maxChars: params.maxChars,
    allowNewlines: true,
    offerAllowed: false,
    needsCheck: "forbid",
    bookingRoute: true,
  });
  let fatal = !intro.ok;
  // 첫 문장에 상호가 있는지
  const name = ctx.data.name;
  if (name && intro.ok) {
    const first = splitSentences(intro.text)[0] ?? "";
    if (!compactLower(first).includes(compactLower(name))) {
      repairs.push({ path: "introText", rejected: first, reason: "첫 문장에 상호가 없어요." });
      fatal = true;
    }
  }
  // 대표 키워드: keywordCount 개, 띄어쓰기·상호·중복 없이
  const keywords: string[] = [];
  const seen = new Set<string>();
  (output.placeKeywords ?? []).forEach((raw, i) => {
    const path = `placeKeywords[${i}]`;
    const keyword = (raw ?? "").trim();
    if (!keyword || /\s/.test(keyword)) {
      repairs.push({ path, rejected: raw, reason: "대표 키워드에는 띄어쓰기를 넣지 않아요." });
      return;
    }
    if (name && compactLower(keyword).includes(compactLower(name))) {
      repairs.push({ path, rejected: raw, reason: "대표 키워드에는 상호를 넣지 않아요." });
      return;
    }
    if (seen.has(compactLower(keyword))) {
      repairs.push({ path, rejected: raw, reason: "같은 키워드가 두 번 있어요." });
      return;
    }
    const r = field(path, keyword, { offerAllowed: false, needsCheck: "forbid" });
    if (!r.ok) return;
    seen.add(compactLower(keyword));
    keywords.push(r.text);
  });
  if (keywords.length < params.keywordCount) {
    repairs.push({ path: "placeKeywords", rejected: "", reason: `대표 키워드가 ${params.keywordCount}개보다 모자라요.` });
    fatal = true;
  }
  const keywordsUsed = checkKeywords(intro.text, cleanList(output.keywordsUsed, 20), ctx, warnings);
  return {
    draft: {
      introText: intro.text,
      placeKeywords: keywords.slice(0, params.keywordCount),
      keywordsUsed,
      missingInfo: cleanList(output.missingInfo),
      notApplied: tidySpaces(stripControlChars(output.notApplied ?? "", { keepNewlines: false })).slice(0, 300),
    },
    repairs,
    fatal,
    warnings,
  };
}

export function evaluatePlaceNews(output: P5NewsOutput, params: P5NewsParams, ctx: CheckShopContext): PlaceEvaluation<P5NewsOutput> {
  const repairs: RepairReason[] = [];
  const warnings: ServerCheckFinding[] = [];
  const field = makeField(ctx, repairs, warnings);
  const offerAllowed = params.newsTopic === "event";
  const title = field("title", output.title, { maxChars: params.titleMaxChars, offerAllowed, needsCheck: "forbid", bookingRoute: true });
  const body = field("body", output.body, {
    minChars: NEWS_BODY_MIN,
    maxChars: params.bodyMaxChars,
    allowNewlines: true,
    offerAllowed,
    needsCheck: "forbid",
    bookingRoute: true,
  });
  const keywordsUsed = checkKeywords(body.text, cleanList(output.keywordsUsed, 20), ctx, warnings);
  return {
    draft: {
      title: title.text,
      body: body.text,
      keywordsUsed,
      missingInfo: cleanList(output.missingInfo),
      notApplied: tidySpaces(stripControlChars(output.notApplied ?? "", { keepNewlines: false })).slice(0, 300),
    },
    repairs,
    fatal: !title.ok || !body.ok,
    warnings,
  };
}
