import { escapeRegExp } from "./text";

/**
 * 숫자 검사 (engine-prompts.md "서버 코드 검사 목록 · 숫자 / 숫자 말").
 *
 * 숫자: 허용 고유명사(상호, 메뉴명, 동네·역·출구 이름, region.searchNames)와
 *       조건부 허용 표현(1인, 1:1, 1대1 — strengths 나 intro 에 "1인" 또는 "1:1"이 있는 가게만)을 지운 뒤
 *       반각·전각 숫자, %, ％, 퍼센트를 찾는다 → 후보 제거.
 * 숫자 말: 반값, 공짜, 두 배, 만 원대, 한글 수사 뒤에 원·퍼센트·분·시간이 오는 표현 → 경고만 (P9 로 넘김).
 */

/** 모든 문자 체계의 숫자(\p{Nd}: 반각·전각 포함), 동그라미 숫자, 퍼센트 기호·말. 찾으면 숫자 덩어리 전체(예: "20%")를 돌려준다 */
const DIGIT_OR_PERCENT =
  /[\p{Nd}\u2460-\u2473\u2776-\u277F]+(?:[.,:][\p{Nd}]+)*\s*(?:[%\uFF05]|퍼센트|프로)?|[%\uFF05]|퍼센트|프로(?=\s*(할인|적립|off))/u;

/** 조건부 허용 표현 (매장 형태: 1인 관리실, 1:1 상담) */
const ONE_TO_ONE = /(?<![\p{Nd}])1\s*(?::|：|대)\s*1(?![\p{Nd}])|(?<![\p{Nd}])1\s*인/gu;

export interface NumberCheckContext {
  /** 숫자가 있어도 되는 고유명사 (상호, 메뉴명, 동네·역·출구, searchNames 등) */
  allowedTerms: string[];
  /** strengths·intro 에 "1인"·"1:1" 이 있는 가게면 true */
  allowOneToOne: boolean;
}

/** 이 가게가 "1인", "1:1" 표현을 써도 되는지 */
export function shopAllowsOneToOne(data: { strengths: string[]; intro: string }): boolean {
  const source = [...data.strengths, data.intro].join(" ");
  return /1\s*인|1\s*[:：]\s*1|1\s*대\s*1/.test(source);
}

/** 허용 고유명사와 조건부 표현을 지운 글 */
export function removeAllowedNumberTerms(text: string, ctx: NumberCheckContext): string {
  let out = text;
  const terms = new Set<string>();
  for (const term of ctx.allowedTerms) {
    if (!term) continue;
    terms.add(term);
    terms.add(term.replace(/\s+/g, "")); // 해시태그·키워드는 띄어쓰기를 없앤다
  }
  // 긴 것부터 지운다 (짧은 이름이 긴 이름 일부를 먼저 지우지 않게)
  for (const term of [...terms].sort((a, b) => b.length - a.length)) {
    if (!/[\p{Nd}]/u.test(term)) continue; // 숫자가 없는 이름은 지울 필요 없음
    out = out.replace(new RegExp(escapeRegExp(term), "g"), " ");
  }
  if (ctx.allowOneToOne) out = out.replace(ONE_TO_ONE, " ");
  return out;
}

/** 숫자 규칙 위반이면 찾은 글자를, 아니면 null */
export function findDigitViolation(text: string, ctx: NumberCheckContext): string | null {
  const rest = removeAllowedNumberTerms(text, ctx);
  const match = DIGIT_OR_PERCENT.exec(rest);
  return match ? match[0] : null;
}

/** 한글로 쓴 숫자 표현 (경고만) */
const SINO_NUMBER = "(?:[일이삼사오육칠팔구]?[십백천만]+[일이삼사오육칠팔구]?)+";
const NATIVE_NUMBER = "(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|스무|서른|마흔|쉰)";
const NUMBER_WORD_PATTERNS: RegExp[] = [
  /반값|반액|공짜|곱절/,
  /(?:두|세|네)\s*배/,
  /만\s*원대|천\s*원대|만\s*원\s*(?:대|이하|미만)/,
  new RegExp(`${SINO_NUMBER}\\s*(?:원|퍼센트|프로|분|시간|회|명)`),
  // "한번 들러 보세요" 같은 말은 숫자 정보가 아니므로 "번"은 보지 않는다
  new RegExp(`(?<![가-힣])${NATIVE_NUMBER}\\s*(?:시간|회|가지\\s*혜택)`),
  /반\s*시간/,
];

/** 한글 숫자 표현이 있으면 그 부분을, 없으면 null */
export function findNumberWord(text: string): string | null {
  for (const pattern of NUMBER_WORD_PATTERNS) {
    const match = pattern.exec(text);
    if (match) return match[0];
  }
  return null;
}

/** 전각 숫자를 반각으로 */
export function toHalfWidthDigits(text: string): string {
  return text.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
}

/** 숫자 토큰 목록 (P3-1 숫자 대조). 예: "1인 1회, 20%" → ["1", "1", "20"] */
export function extractNumberTokens(text: string): string[] {
  return [...toHalfWidthDigits(text).matchAll(/\d+(?:[.,]\d+)*/g)].map((m) => m[0].replace(/,/g, ""));
}

/** 두 숫자 목록이 개수까지 같은지 (순서 무관) */
export function sameNumberMultiset(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sorted = (list: string[]) => [...list].map((n) => String(Number(n))).sort();
  const x = sorted(a);
  const y = sorted(b);
  return x.every((v, i) => v === y[i]);
}

/** "숫자+바로 뒤 단어" (P8). 예: "게시물 8개를" → { number: "8", unit: "개" } */
export function extractNumberWithUnit(text: string): Array<{ number: string; unit: string; raw: string; index: number }> {
  const half = toHalfWidthDigits(text);
  return [...half.matchAll(/(\d+(?:[.,]\d+)*)\s*([가-힣A-Za-z%]?)/g)].map((m) => ({
    number: m[1].replace(/,/g, ""),
    unit: m[2] ?? "",
    raw: `${m[1]}${m[2] ?? ""}`,
    index: m.index ?? 0,
  }));
}
