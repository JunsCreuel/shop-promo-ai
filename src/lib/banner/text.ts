/**
 * 배너 글자 도우미 (순수 함수 — 서버·브라우저 어디서나 씀).
 *
 * - 글자 수는 그래핌(사람이 보는 글자 하나) 단위로 센다. engine-prompts.md "글자 수" 검사와 같은 방법.
 * - 배너 글은 한 줄짜리라서 줄바꿈·제어 문자를 지우고 공백을 하나로 모은다.
 */

const graphemeSegmenter = new Intl.Segmenter("ko", { granularity: "grapheme" });

/** 공백·문장부호를 포함한 글자 수 (그래핌 기준). 예: "첫 방문" → 4 */
export function graphemeLength(text: string): number {
  return Array.from(graphemeSegmenter.segment(text)).length;
}

/**
 * 화면에 보이지 않거나 글자 방향을 뒤집는 문자들.
 * - \p{Cc}: 탭·줄바꿈 같은 제어 문자
 * - U+200B~U+200F: 폭 없는 공백, 방향 표시
 * - U+202A~U+202E, U+2066~U+2069: 글자 방향 바꾸기(눈속임에 쓰임)
 * - U+2060~U+2064, U+FEFF: 보이지 않는 연결 문자
 */
const INVISIBLE_CHARS = /[\p{Cc}​-‏‪-‮⁠-⁤⁦-⁩﻿]/gu;

/** 한 줄 글로 정리: 보이지 않는 문자는 공백으로, 공백은 하나로, 앞뒤 공백은 지운다. */
export function cleanLine(text: string): string {
  return text.normalize("NFC").replace(INVISIBLE_CHARS, " ").replace(/\s+/g, " ").trim();
}

/** 전각 숫자(０~９)를 보통 숫자로 바꾼다. */
function toHalfWidthDigits(text: string): string {
  return text.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
}

/**
 * 글 속의 숫자 덩어리 목록. "1인 1회, 10,000원" → ["1", "1", "10,000"]
 * P3-1(조건 줄 줄이기) 규칙: 줄인 문장의 숫자 목록이 원문과 개수까지 같아야 한다(순서 무관).
 */
export function numberTokens(text: string): string[] {
  return toHalfWidthDigits(text).match(/[0-9]+(?:[.,][0-9]+)*/g) ?? [];
}

/** 두 글의 숫자 목록이 순서와 상관없이 똑같은지 */
export function sameNumberTokens(a: string, b: string): boolean {
  const left = numberTokens(a).sort();
  const right = numberTokens(b).sort();
  return left.length === right.length && left.every((token, i) => token === right[i]);
}
