/**
 * 입력 글 정리 (순수 함수, 화면·서버 어디서나 씀).
 *
 * - 제어 문자(줄바꿈 말고), 보이지 않는 글자(zero-width), 글자 방향을 뒤집는 문자(bidi)를 지운다.
 *   → 화면이 깨지거나, 다른 글처럼 보이게 속이는 것을 막는다.
 * - 한 줄 칸은 줄바꿈도 공백으로 바꾼다. 여러 줄 칸은 빈 줄을 2개까지만 남긴다.
 * - 앞뒤 공백을 지운다.
 */

// 줄바꿈(\n)을 뺀 제어 문자: U+0000~U+0009, U+000B~U+001F, U+007F~U+009F
const CONTROL_EXCEPT_NEWLINE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g;
// 보이지 않는 글자·방향 바꾸는 글자: zero-width space, word joiner, BOM, bidi embedding/override/isolate
const INVISIBLE = /[​⁠﻿‪-‮⁦-⁩]/g;
export interface CleanTextOptions {
  /** 여러 줄 입력이면 true (줄바꿈을 남긴다) */
  multiline?: boolean;
}

/** 짝이 안 맞는 서로게이트(깨진 글자 조각)를 지운다. */
function dropLoneSurrogates(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const isHigh = code >= 0xd800 && code <= 0xdbff;
    const isLow = code >= 0xdc00 && code <= 0xdfff;
    if (isHigh) {
      const next = value.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += value[i] + value[i + 1];
        i++;
      }
      continue;
    }
    if (isLow) continue;
    out += value[i];
  }
  return out;
}

export function cleanText(value: string, options: CleanTextOptions = {}): string {
  let text = dropLoneSurrogates(value).normalize("NFC");
  text = text.replace(/\r\n?/g, "\n").replace(/\t/g, " ");
  text = text.replace(CONTROL_EXCEPT_NEWLINE, "").replace(INVISIBLE, "");

  if (options.multiline) {
    text = text
      .split("\n")
      .map((line) => line.replace(/ {2,}/g, " ").trimEnd())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n");
  } else {
    text = text.replace(/\n+/g, " ").replace(/ {2,}/g, " ");
  }
  return text.trim();
}

/** 숫자(반각·전각)가 들어 있는지 */
export function hasDigit(value: string): boolean {
  return /[0-9０-９]/.test(value);
}
