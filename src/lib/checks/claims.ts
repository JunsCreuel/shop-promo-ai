import {
  BANNED_CLAIMS,
  BENEFIT_SIZE_TERMS,
  COMPENSATION_TERMS,
  MEDICAL_DEVICE_WORDS,
  OFFER_TERMS,
  PRICE_LEVEL_TERMS,
  UNCONDITIONAL_TERMS,
  URGENCY_TERMS,
  type TermRule,
} from "./lists";
import { maskPlaceTokens } from "./region";
import { compactLower, escapeRegExp } from "./text";

/**
 * 단어 목록 검사 (의료·최상급, 가격 수준, 금지어, 조건 없는 혜택, 혜택 단어).
 * 찾은 규칙을 돌려주고, 없으면 null.
 */

export interface TermMatch {
  term: string;
  label: string;
}

const regexCache = new Map<string, RegExp>();

/** "효과 보장" → /효과\s*보장/i (단어 사이 공백은 있어도 없어도) */
function termRegex(term: string): RegExp {
  let re = regexCache.get(term);
  if (!re) {
    re = new RegExp(term.trim().split(/\s+/).map(escapeRegExp).join("\\s*"), "i");
    regexCache.set(term, re);
  }
  return re;
}

function firstMatch(text: string, rules: TermRule[]): TermMatch | null {
  for (const rule of rules) {
    if (termRegex(rule.term).test(text)) return { term: rule.term, label: rule.label };
  }
  return null;
}

/** 이름 하나를 글자 사이 공백이 있든 없든 찾는 정규식 (해시태그는 띄어쓰기를 없앤다) */
function nameRegex(name: string): RegExp {
  const chars = [...name.replace(/\s+/g, "")].map(escapeRegExp);
  return new RegExp(chars.join("\\s*"), "gi");
}

/**
 * 검사 전에 이름(메뉴명·상호·지역 이름)과 "~역" 같은 장소 이름을 가린 글.
 * 메뉴명 안의 단어는 금지어 검사에서 예외다 (예: 메뉴명 "고주파 리프팅 관리"는 그대로 쓸 수 있음).
 * "서면역" 의 "면역" 처럼 장소 이름 안의 글자를 금지어로 잘못 보지 않게 장소 이름도 가린다.
 */
export function maskNames(text: string, names: string[]): string {
  let out = text;
  for (const name of [...names].filter((n) => n.trim().length > 0).sort((a, b) => b.length - a.length)) {
    out = out.replace(nameRegex(name), " | ");
  }
  return maskPlaceTokens(out);
}

/** 의료·효과 단정·최상급·의료 비교·기기 이름 (BANNED_CLAIMS). names = 예외인 이름 */
export function findBannedClaim(text: string, names: string[]): TermMatch | null {
  const masked = maskNames(text, names);
  const found = firstMatch(masked, BANNED_CLAIMS);
  if (found) return found;
  for (const rule of MEDICAL_DEVICE_WORDS) {
    if (new RegExp(`(?<![a-z])${escapeRegExp(rule.term)}(?![a-z])`, "i").test(masked)) return { term: rule.term, label: rule.label };
  }
  return null;
}

export function findPriceLevel(text: string, names: string[]): TermMatch | null {
  return firstMatch(maskNames(text, names), PRICE_LEVEL_TERMS);
}

/** avoidWords: 금지어와 문구를 둘 다 공백 제거·소문자로 바꿔 포함 여부 (문서 그대로) */
export function findAvoidWord(text: string, avoidWords: string[]): string | null {
  const compact = compactLower(text);
  for (const word of avoidWords) {
    const w = compactLower(word);
    if (w && compact.includes(w)) return word;
  }
  return null;
}

/**
 * 조건 없어 보이는 혜택 (무조건, 누구나, 전원, 평생, 100%, 공짜)과 근거 없는 재촉 표현.
 * urgencyBasis: 이벤트 데이터 글(제목·혜택·조건). 거기에 같은 말(예: 선착순)이 있으면 재촉 표현을 허용한다.
 */
export function findUnconditionalOffer(text: string, urgencyBasis: string): TermMatch | null {
  const found = firstMatch(text, UNCONDITIONAL_TERMS);
  if (found) return found;
  for (const rule of URGENCY_TERMS) {
    if (termRegex(rule.term).test(text) && !termRegex(rule.term).test(urgencyBasis)) return { term: rule.term, label: rule.label };
  }
  return null;
}

/** offerAllowed 가 false 인 칸의 할인·이벤트·혜택·증정 같은 말. names(메뉴명·상호) 안은 예외 */
export function findOfferWord(text: string, names: string[]): TermMatch | null {
  return firstMatch(maskNames(text, names), OFFER_TERMS);
}

/** 혜택 크기를 뜻하는 말 (무료, 반값, 공짜, 퍼센트) */
export function findBenefitSizeWord(text: string, names: string[]): TermMatch | null {
  return firstMatch(maskNames(text, names), BENEFIT_SIZE_TERMS);
}

/** P10 보상·대가 표현 */
export function findCompensation(text: string): TermMatch | null {
  return firstMatch(text, COMPENSATION_TERMS);
}

/** 아무 목록에서나 찾기 (작업별 추가 검사용) */
export function findTerm(text: string, rules: TermRule[]): TermMatch | null {
  return firstMatch(text, rules);
}
