import { DATA_KEY_NAMES } from "./lists";

/**
 * 자리표시자·누출, 연락처·링크 검사 (engine-prompts.md "서버 코드 검사 목록").
 * - 자리표시자·누출: 중괄호, 대괄호, OO, ○○, 꺾쇠 태그, 데이터 키 이름(price, menus, slotId 등) → 후보 제거
 * - 연락처·링크: URL, 도메인, 이메일, @아이디, 전화번호 모양 → 후보 제거
 */

const DATA_KEYS = new Set(DATA_KEY_NAMES);

const PLACEHOLDER_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /[{}]/, label: "중괄호 자리표시자" },
  { pattern: /[[\]［］]/, label: "대괄호 자리표시자" },
  { pattern: /(?<![A-Za-z])(?:OO|XX|xx|oo)(?![A-Za-z])/, label: "OO 자리표시자" },
  { pattern: /[○◯●□■△▲◇◆☆★]{2,}|ㅇㅇ|ㅁㅁ/, label: "○○ 자리표시자" },
  { pattern: /[<>＜＞〈〉《》]/, label: "꺾쇠(태그 모양)" },
];

/** 자리표시자·지시 누출이 있으면 그 이유를, 없으면 null */
export function findPlaceholder(text: string): string | null {
  for (const { pattern, label } of PLACEHOLDER_PATTERNS) {
    if (pattern.test(text)) return label;
  }
  for (const match of text.matchAll(/[A-Za-z_]{3,}/g)) {
    if (DATA_KEYS.has(match[0])) return `데이터 이름(${match[0]})`;
  }
  return null;
}

const CONTACT_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /https?:\/\/|www\./i, label: "링크 주소" },
  { pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z.]{2,}/, label: "이메일" },
  { pattern: /(?<![A-Za-z0-9])[A-Za-z0-9-]+\.(?:com|net|kr|co|me|io|ly|org|shop|site|link|app|biz|info|page|store)(?![A-Za-z])/i, label: "사이트 주소" },
  { pattern: /(?:^|[^A-Za-z0-9])@[A-Za-z0-9_.]{2,}/, label: "계정 아이디(@)" },
  { pattern: /(?<!\d)(?:0\d{1,2}|1\d{3})[-.\s)]*\d{3,4}[-.\s]*\d{4}(?!\d)/, label: "전화번호" },
  { pattern: /[０-９]{2,4}[-－.\s]?[０-９]{3,4}[-－.\s]?[０-９]{4}/, label: "전화번호" },
];

/** 연락처·링크가 있으면 그 종류를, 없으면 null */
export function findContact(text: string): string | null {
  for (const { pattern, label } of CONTACT_PATTERNS) {
    if (pattern.test(text)) return label;
  }
  return null;
}
