import type { P4Output, P4Params, RepairReason, ServerCheckFinding } from "@/lib/ai/types";
import { checkCopy, type CheckShopContext, type CopyRules } from "../copy";
import { countEmoji, emojiOnlyAtSentenceEnd, tidySpaces } from "../format";
import { compactLower, normalizeForCompare, stripControlChars } from "../text";

/**
 * 인스타그램 게시물(P4) 검사. engine-prompts.md "P4 서버에서 확인할 것".
 * offerAllowed 는 서버가 copyPath 별로 정한다: topic 이 eventPromo 면 hook·body·imageText 는 true,
 * bookingGuide·hashtags 는 언제나 false.
 */

export const P4_LIMITS = {
  hook: 25,
  imageText: 14,
  imageTextCount: 2,
  bodyMax: 400,
  bodyMin: 180,
  bodyMinWithMissingInfo: 130,
  bookingGuide: 80,
  photoMin: 2,
  photoMax: 3,
  lightEmojiMax: 3,
  /** 인스타그램 캡션 한도 */
  caption: 2200,
} as const;

export interface FieldCheck {
  path: string;
  ok: boolean;
  text: string;
  findings: ServerCheckFinding[];
}

export interface InstagramEvaluation {
  draft: P4Output;
  /** 재생성이 필요한 문제 (hook·body·bookingGuide 탈락, 이모지 수, imageText·해시태그 모자람) */
  repairs: RepairReason[];
  /** 마지막 회차에도 남으면 저장하지 않는 문제 (hook·body·bookingGuide) */
  fatal: boolean;
  warnings: ServerCheckFinding[];
}

export function offerAllowedForP4(topic: P4Params["topic"], field: "hook" | "body" | "imageText" | "bookingGuide" | "hashtags"): boolean {
  if (field === "bookingGuide" || field === "hashtags") return false;
  return topic === "eventPromo";
}

function cleanInfo(list: string[]): string[] {
  return (list ?? []).map((m) => stripControlChars(m ?? "", { keepNewlines: false }).trim().slice(0, 200)).filter(Boolean).slice(0, 10);
}

/** 해시태그 하나 정리: 앞의 '#' 은 떼어 주고, 띄어쓰기·특수문자가 있으면 탈락 */
export function cleanHashtag(raw: string): { tag: string; problem: string | null } {
  const tag = (raw ?? "").trim().replace(/^#+/, "");
  if (!tag) return { tag, problem: "비어 있어요." };
  if (/\s/.test(tag)) return { tag, problem: "해시태그에 띄어쓰기가 있어요." };
  if (/[^\p{L}\p{N}_]/u.test(tag)) return { tag, problem: "해시태그에 특수문자가 있어요." };
  return { tag, problem: null };
}

/** 지역 해시태그 확인용 어간 ("성수동" → "성수", "성수역" → "성수") */
export function regionStems(region: { neighborhood: string; station: string; searchNames: string[] }): string[] {
  const stems = [region.neighborhood.replace(/동$/, ""), region.station.replace(/역$/, ""), ...region.searchNames];
  return stems.map(compactLower).filter((s) => s.length > 0);
}

export function evaluateInstagram(output: P4Output, params: P4Params, ctx: CheckShopContext): InstagramEvaluation {
  const warnings: ServerCheckFinding[] = [];
  const repairs: RepairReason[] = [];
  let fatal = false;
  const light = params.emojiPolicy === "light";
  const missingInfo = cleanInfo(output.missingInfo);

  const field = (path: string, raw: string, rules: Omit<CopyRules, "path">): FieldCheck => {
    const r = checkCopy(raw ?? "", ctx, { ...rules, path });
    warnings.push(...r.findings.filter((f) => f.action === "warn"));
    const removes = r.findings.filter((f) => f.action === "remove");
    for (const f of removes) repairs.push({ path, rejected: r.text, reason: f.reason });
    return { path, ok: removes.length === 0, text: r.text, findings: r.findings };
  };

  const hook = field("hook", output.hook, {
    maxChars: P4_LIMITS.hook,
    offerAllowed: offerAllowedForP4(params.topic, "hook"),
    allowEmoji: light,
    needsCheck: "forbid",
    bookingRoute: true,
  });
  const body = field("body", output.body, {
    maxChars: P4_LIMITS.bodyMax,
    minChars: missingInfo.length > 0 ? P4_LIMITS.bodyMinWithMissingInfo : P4_LIMITS.bodyMin,
    allowNewlines: true,
    allowEmoji: light,
    offerAllowed: offerAllowedForP4(params.topic, "body"),
    needsCheck: "forbid",
    bookingRoute: true,
  });
  const bookingGuide = field("bookingGuide", output.bookingGuide, {
    maxChars: P4_LIMITS.bookingGuide,
    offerAllowed: false,
    needsCheck: "forbid",
    bookingRoute: true,
  });
  if (!hook.ok || !body.ok || !bookingGuide.ok) fatal = true;

  // 이모지: none 이면 0 (위 검사가 잡음), light 면 hook+body 합쳐 3개 이하, 문장 끝에만
  if (light) {
    const emoji = countEmoji(hook.text) + countEmoji(body.text);
    if (emoji > P4_LIMITS.lightEmojiMax) {
      repairs.push({ path: "body", rejected: "", reason: `이모지는 hook 과 body 를 합쳐 ${P4_LIMITS.lightEmojiMax}개까지예요 (${emoji}개).` });
      fatal = true;
    }
    if (!emojiOnlyAtSentenceEnd(hook.text) || !emojiOnlyAtSentenceEnd(body.text)) {
      warnings.push({ path: "body", kind: "format", action: "warn", text: "", reason: "이모지는 문장 끝에만 쓰는 것을 권해요." });
    }
  }

  // 이미지 문구: 정확히 2개, 각 14자 이하
  const imageText: string[] = [];
  const seenImage = new Set<string>();
  (output.imageText ?? []).forEach((raw, i) => {
    const r = field(`imageText[${i}]`, raw, {
      maxChars: P4_LIMITS.imageText,
      offerAllowed: offerAllowedForP4(params.topic, "imageText"),
      needsCheck: "forbid",
    });
    const key = normalizeForCompare(r.text);
    if (r.ok && !seenImage.has(key)) imageText.push(r.text);
    seenImage.add(key);
  });
  if (imageText.length < P4_LIMITS.imageTextCount) {
    repairs.push({ path: "imageText", rejected: "", reason: `이미지 문구가 ${P4_LIMITS.imageTextCount}개보다 모자라요.` });
  }

  // 해시태그: 정확히 hashtagCount 개, '#'·공백·특수문자·중복 없이
  const hashtags: string[] = [];
  const seenTags = new Set<string>();
  (output.hashtags ?? []).forEach((raw, i) => {
    const { tag, problem } = cleanHashtag(raw);
    const path = `hashtags[${i}]`;
    if (problem) {
      repairs.push({ path, rejected: raw, reason: problem });
      return;
    }
    const key = compactLower(tag);
    if (seenTags.has(key)) {
      repairs.push({ path, rejected: raw, reason: "같은 해시태그가 두 번 있어요." });
      return;
    }
    const r = checkCopy(tag, ctx, { path, offerAllowed: false, needsCheck: "forbid" });
    warnings.push(...r.findings.filter((f) => f.action === "warn"));
    if (r.rejected) {
      for (const f of r.findings.filter((x) => x.action === "remove")) repairs.push({ path, rejected: tag, reason: f.reason });
      return;
    }
    seenTags.add(key);
    hashtags.push(tag);
  });
  if (hashtags.length < params.hashtagCount) {
    repairs.push({ path: "hashtags", rejected: "", reason: `해시태그가 ${params.hashtagCount}개보다 모자라요 (${hashtags.length}개).` });
  }
  const finalTags = hashtags.slice(0, params.hashtagCount);
  const stems = regionStems(ctx.data.region);
  if ((ctx.data.region.neighborhood || ctx.data.region.station) && !finalTags.some((t) => stems.some((s) => compactLower(t).includes(s)))) {
    warnings.push({ path: "hashtags", kind: "regionGuess", action: "warn", text: finalTags.join(" "), reason: "동네·역 이름이 들어간 해시태그가 없어요." });
  }

  // 사진 제안: 2~3개, photoId 는 빈 문자열이거나 가게 사진 id
  const photoIds = new Set(ctx.data.photos.map((p) => p.id));
  const photoSuggestions = (output.photoSuggestions ?? []).slice(0, P4_LIMITS.photoMax).map((p, i) => {
    let photoId = (p.photoId ?? "").trim();
    if (photoId && !photoIds.has(photoId)) {
      warnings.push({ path: `photoSuggestions[${i}].photoId`, kind: "placeholder", action: "warn", text: photoId, reason: "없는 사진 id 라서 비웠어요." });
      photoId = "";
    }
    return { photoId, description: tidySpaces(stripControlChars(p.description ?? "", { keepNewlines: false })).slice(0, 200) };
  });
  if (photoSuggestions.length < P4_LIMITS.photoMin) {
    warnings.push({ path: "photoSuggestions", kind: "count", action: "warn", text: "", reason: "추천 사진이 2개보다 적어요." });
  }

  return {
    draft: {
      hook: hook.text,
      body: body.text,
      bookingGuide: bookingGuide.text,
      hashtags: finalTags,
      imageText: imageText.slice(0, P4_LIMITS.imageTextCount),
      photoSuggestions,
      missingInfo,
      notApplied: tidySpaces(stripControlChars(output.notApplied ?? "", { keepNewlines: false })).slice(0, 300),
    },
    repairs,
    fatal,
    warnings,
  };
}
