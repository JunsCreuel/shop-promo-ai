import { z } from "zod";

/**
 * 매니저 화면 입력 글 정리 (순수 함수, 화면·서버 어디서나 import 가능).
 *
 * - 보이지 않는 제어 문자(줄바꿈 제외), 방향 바꾸기 문자, 폭 없는 공백을 지운다.
 *   (화면에서 글자 순서를 속이거나, 로그·복사 글을 깨뜨리는 데 쓰일 수 있음)
 * - 줄바꿈은 \n 하나로 맞추고, 탭은 띄어쓰기로 바꾼다.
 * - 앞뒤 공백을 지운다.
 */

// C0·C1 제어 문자(\n 은 남김), 폭 없는 문자, 방향 바꾸기 문자, BOM
const INVISIBLE_CHARS = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F​-‏‪-‮⁠-⁩﻿]/g;

/** 여러 줄 글 정리 (줄바꿈은 남긴다, 빈 줄은 두 줄까지만) */
export function cleanText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    .replace(INVISIBLE_CHARS, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 한 줄 글 정리 (줄바꿈도 띄어쓰기로) */
export function cleanLine(value: string): string {
  return cleanText(value).replace(/\s*\n\s*/g, " ");
}

/**
 * 글 칸 zod 스키마. 먼저 정리한 뒤 글자 수를 잰다.
 * 예: zText({ max: 200 }) / zText({ max: 50, min: 1, line: true })
 */
export function zText({ max, min = 0, line = false }: { max: number; min?: number; line?: boolean }) {
  return z
    .string()
    .max(max * 2) // 정리하기 전에도 너무 긴 값은 바로 거절 (아주 긴 입력으로 서버를 괴롭히지 못하게)
    .transform(line ? cleanLine : cleanText)
    .pipe(
      min > 0
        ? z.string().min(min, "내용을 적어 주세요.").max(max, `${max}자 이내로 적어 주세요.`)
        : z.string().max(max, `${max}자 이내로 적어 주세요.`),
    );
}
