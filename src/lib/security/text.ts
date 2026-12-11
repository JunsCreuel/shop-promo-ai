/**
 * 입력 글 정리 (순수 함수).
 * 제어 문자(줄바꿈 제외)를 지우고 앞뒤 공백을 없앤다.
 */

// 탭(\t)·줄바꿈(\n, \r)은 남기고, 나머지 제어 문자와 보이지 않는 방향 바꾸기 글자는 지운다.
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‎‏‪-‮⁦-⁩]/g;

export function stripControlChars(value: string): string {
  return value.replace(CONTROL_CHARS, "");
}

/** 한 줄 입력(이름·전화번호 등): 제어 문자와 줄바꿈까지 지우고 trim */
export function cleanSingleLine(value: string): string {
  return stripControlChars(value)
    .replace(/[\t\r\n]+/g, " ")
    .trim();
}
