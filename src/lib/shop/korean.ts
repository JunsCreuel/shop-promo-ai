/**
 * 한국어 조사 붙이기 (순수 함수). 오류 문장을 자연스럽게 만들 때 쓴다.
 * 예: withJosa("가게 이름", "은/는") → "가게 이름은", withJosa("주소", "을/를") → "주소를"
 */
export type JosaPair = "은/는" | "을/를" | "이/가" | "과/와";

/** 마지막 글자에 받침이 있는지. 한글이 아니면 받침 없음으로 본다. */
export function hasBatchim(word: string): boolean {
  const last = word.trim().slice(-1);
  if (!last) return false;
  const code = last.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

export function withJosa(word: string, pair: JosaPair): string {
  const [withFinal, withoutFinal] = pair.split("/");
  return `${word}${hasBatchim(word) ? withFinal : withoutFinal}`;
}

/** "로/으로" 중 맞는 것: 받침이 없거나 ㄹ 받침이면 "로". 예: euro("케어") → "로", euro("상담") → "으로" */
export function euro(word: string): "로" | "으로" {
  const code = word.trim().slice(-1).charCodeAt(0);
  const isRieul = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 8;
  return hasBatchim(word) && !isRieul ? "으로" : "로";
}
