/**
 * 형식 검사 (engine-prompts.md "서버 코드 검사 목록 · 형식"): 이모지 정책, 마크다운 기호, 줄바꿈.
 */

const segmenter = new Intl.Segmenter("ko", { granularity: "grapheme" });
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** 이모지 개수 (그래핌 기준. 피부색·결합 이모지도 하나로 센다) */
export function countEmoji(text: string): number {
  let count = 0;
  for (const { segment } of segmenter.segment(text)) {
    if (EMOJI.test(segment) && !/^[©®™]$/.test(segment)) count += 1;
  }
  return count;
}

/**
 * 이모지가 문장 끝에만 있는지 (P4 light: "문장 끝에만"). 경고용.
 * 문장 끝 = 그 뒤로 줄 끝까지 이모지·공백·문장부호뿐이거나, 바로 앞이 문장부호·"요/다/죠" 같은 끝말일 때.
 */
export function emojiOnlyAtSentenceEnd(text: string): boolean {
  for (const line of text.split("\n")) {
    const segments = [...segmenter.segment(line)].map((s) => s.segment);
    for (let i = 0; i < segments.length; i += 1) {
      if (!EMOJI.test(segments[i])) continue;
      const after = segments.slice(i + 1).join("");
      if (/^[\s.!?~\p{Extended_Pictographic}\u200D\uFE0F]*$/u.test(after)) continue;
      const before = segments.slice(0, i).join("").trimEnd();
      if (/[.!?~요다죠까네세]$/.test(before)) continue;
      return false;
    }
  }
  return true;
}

const MARKDOWN = [
  /\*/, // 별표 (굵게·목록)
  /#/, // 샵 (제목·해시태그)
  /`/,
  /~~/,
  /__/,
  /\]\(/, // [글](주소)
  /^\s*[-•▪►▶✓✔]\s/m, // 목록 기호
  /^\s*\d+[.)]\s/m, // 번호 목록
  /^\s*>/m, // 인용
];

/** 마크다운 기호가 있으면 true */
export function hasMarkdown(text: string): boolean {
  return MARKDOWN.some((pattern) => pattern.test(text));
}

export function hasNewline(text: string): boolean {
  return /\n/.test(text);
}

/** 줄바꿈을 공백 하나로 (줄바꿈이 허용되지 않는 칸 정리) */
export function flattenNewlines(text: string): string {
  return text.replace(/\s*\n+\s*/g, " ").trim();
}

/** 앞뒤 공백, 겹친 공백 정리 (줄바꿈은 남김) */
export function tidySpaces(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/[ \u00A0\u3000]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countExclamations(text: string): number {
  return (text.match(/[!！]/g) ?? []).length;
}
