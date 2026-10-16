/**
 * 글자 다루기 도우미 (순수 함수). 서버 검사와 AI 입력 정리가 같이 쓴다.
 */

const segmenter = new Intl.Segmenter("ko", { granularity: "grapheme" });

/**
 * 글자 수 (그래핌 기준, 공백·문장부호 포함). engine-prompts.md "서버 코드 검사 목록 · 글자 수".
 * 예: "가😀ㅎ" → 3, "é"(e + 결합 문자) → 1
 */
export function graphemeLength(text: string): number {
  return [...segmenter.segment(text)].length;
}

/** 앞에서부터 그래핌 n 개까지만 (글자가 깨지지 않게 자른다) */
export function sliceGraphemes(text: string, max: number): string {
  if (max <= 0) return "";
  let out = "";
  let count = 0;
  for (const { segment } of segmenter.segment(text)) {
    if (count >= max) break;
    out += segment;
    count += 1;
  }
  return out;
}

/**
 * 제어 문자 지우기. 줄바꿈(\n)은 keepNewlines 일 때만 남긴다.
 * - C0(탭 포함, \n 제외)·DEL·C1 제어 문자
 * - 글자 방향을 몰래 바꾸는 문자(U+202A~202E, U+2066~2069, U+200E/200F)
 * - U+2028/2029(줄·문단 구분)는 \n 으로 바꾼다
 */
export function stripControlChars(text: string, options: { keepNewlines?: boolean } = {}): string {
  const keepNewlines = options.keepNewlines ?? true;
  let out = text.replace(/\r\n?/g, "\n").replace(/[\u2028\u2029]/g, "\n").replace(/\t/g, " ");
  out = out.replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "");
  if (!keepNewlines) out = out.replace(/\n+/g, " ");
  return out;
}

/** 비교용: NFC + 소문자 + 공백 없애기 */
export function compactLower(text: string): string {
  return text.normalize("NFC").toLowerCase().replace(/\s+/g, "");
}

/**
 * 중복 비교용 정규화: 공백·문장부호·기호를 없애고 소문자로.
 * engine-prompts.md "같은 칸 안에서 정규화(공백·문장부호 제거) 후 같은 후보는 하나만 남긴다"
 */
export function normalizeForCompare(text: string): string {
  return text.normalize("NFC").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
}

/** 정규식에 넣을 글자 이스케이프 */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 글 안에 needle 이 몇 번 나오는지 (겹치지 않게) */
export function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index >= 0) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

/** 한글 마지막 글자에 받침이 있는지 (조사 고르기: 은/는, 이/가, 을/를, 으로/로) */
export function hasBatchim(word: string): boolean {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  // 한글이 아니면(영어·숫자) 받침 없음으로 본다
  return false;
}

/** "ㄹ" 받침인지 (으로/로 고르기) */
export function hasRieulBatchim(word: string): boolean {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0);
  return code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 8;
}

/** 조사 붙이기. josa(word, "은", "는") */
export function withJosa(word: string, withBatchim: string, withoutBatchim: string): string {
  return `${word}${hasBatchim(word) ? withBatchim : withoutBatchim}`;
}

/** "으로/로" 붙이기 (ㄹ 받침은 "로") */
export function withEuro(word: string): string {
  return `${word}${hasBatchim(word) && !hasRieulBatchim(word) ? "으로" : "로"}`;
}

/** 문장 나누기 (마침표·물음표·느낌표·줄바꿈 기준) */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?。])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
