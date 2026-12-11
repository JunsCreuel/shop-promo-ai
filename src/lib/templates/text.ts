/**
 * 랜딩 문구 글자 도우미 (순수 함수, 화면·서버 어디서든 씀).
 */

/** AI 가 근거가 없을 때 칸 전체에 쓰는 표시 (engine-prompts.md P0 사실 규칙 4) */
export const NEEDS_CHECK_TEXT = "(확인 필요)";

/** "(확인 필요)" 가 들어 있는지 (띄어쓰기가 달라도 같은 것으로 봄) */
export function isNeedsCheck(text: string | null | undefined): boolean {
  if (!text) return false;
  return text.replace(/\s+/g, "").includes("(확인필요)");
}

/**
 * 지울 글자: 제어 문자(줄바꿈·탭 포함), 보이지 않는 방향 바꾸기 글자, 폭 없는 공백.
 * (이모지를 잇는 U+200D 는 남긴다)
 */
const UNSAFE_CHARS = /[\u0000-\u001F\u007F-\u009F​‎‏‪-‮⁦-⁩﻿]/g;

/** 한 줄 문구로 다듬기: 제어 문자 → 공백, 공백 여러 개 → 하나, 앞뒤 공백 제거 */
export function cleanSingleLine(input: string): string {
  return input.replace(UNSAFE_CHARS, " ").replace(/\s+/g, " ").trim();
}

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("ko", { granularity: "grapheme" })
    : null;

/** 글자 수 (공백·문장부호 포함, 이모지·자모 조합도 한 글자). engine-prompts.md "글자 수" 검사와 같은 방식 */
export function graphemeLength(text: string): number {
  if (!segmenter) return Array.from(text).length;
  return Array.from(segmenter.segment(text)).length;
}
