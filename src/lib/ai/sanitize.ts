import { sliceGraphemes, stripControlChars } from "@/lib/checks/text";

/**
 * 태그 안에 넣는 값 정리 (engine-prompts.md "보안과 데이터 갱신 · 태그 탈출 막기").
 * 모든 태그 값은 이 파일의 sanitizeForTag() 하나를 예외 없이 거친다.
 *
 * - JSON 값(shop_data, params, locked_copy, nearby_copy, target_event, notice_input, topic_detail, visit_notes …)
 *   JSON.stringify 결과에서 "<" → "\u003c", ">" → "\u003e" (6글자 이스케이프). JSON 으로 읽으면 같은 글자라 뜻은 그대로.
 * - 일반 텍스트(owner_request, current_text, manager_notes, owner_numbers, review_text, last_month_notes)
 *   "<" → "＜"(U+FF1C), ">" → "＞"(U+FF1E)
 * - 둘 다 제어 문자를 지운다. 비어 있으면 "(없음)" (태그를 빼지 않고 같은 모양 유지)
 */

/** 선택 입력이 비었을 때 넣는 값 */
export const EMPTY_TAG_VALUE = "(없음)";

export type TagInput =
  | { kind: "json"; value: unknown; /** 빈 배열·빈 객체를 (없음)으로 볼지 (기본 true) */ emptyAsNone?: boolean }
  | { kind: "text"; value: string; /** 최대 글자 수 (그래핌). 넘으면 자른다 */ maxChars?: number }
  | null
  | undefined;

/** JSON 안의 글자들에서 제어 문자를 지운다 (객체 키 순서는 그대로) */
function cleanJsonValue(value: unknown): unknown {
  if (typeof value === "string") return stripControlChars(value);
  if (Array.isArray(value)) return value.map(cleanJsonValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, cleanJsonValue(v)]));
  }
  return value;
}

function isEmptyJson(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.keys(value as object).length === 0;
  if (typeof value === "string") return value.trim().length === 0;
  return false;
}

/** JSON 값 → 태그 안에 넣을 글 */
export function sanitizeJsonForTag(value: unknown): string {
  const json = JSON.stringify(cleanJsonValue(value));
  if (json === undefined) return EMPTY_TAG_VALUE;
  return json.replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
}

/** 일반 텍스트 → 태그 안에 넣을 글 */
export function sanitizeTextForTag(value: string, maxChars?: number): string {
  let text = stripControlChars(value).trim();
  if (maxChars !== undefined) text = sliceGraphemes(text, maxChars).trim();
  text = text.replace(/</g, "＜").replace(/>/g, "＞");
  return text.length > 0 ? text : EMPTY_TAG_VALUE;
}

export function sanitizeForTag(input: TagInput): string {
  if (!input) return EMPTY_TAG_VALUE;
  if (input.kind === "text") return sanitizeTextForTag(input.value ?? "", input.maxChars);
  if ((input.emptyAsNone ?? true) && isEmptyJson(input.value)) return EMPTY_TAG_VALUE;
  return sanitizeJsonForTag(input.value);
}

/**
 * 템플릿의 {{변수}} 를 한 번에 바꾼다. 넣은 값 안의 "{{...}}" 는 다시 바꾸지 않는다.
 * 템플릿에 있는데 값이 없으면 설정 오류로 본다 (빠진 태그로 보내지 않음).
 */
export function renderTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{([a-z_]+)\}\}/g, (_, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, name)) {
      throw new Error(`[ai] 템플릿 변수 {{${name}}} 값이 없어요.`);
    }
    return values[name];
  });
}

/** 입력 길이 제한 (engine-prompts.md: 요청 칸은 200자, 리뷰 원문은 1,000자) */
export const TAG_LIMITS = {
  ownerRequest: 200,
  reviewText: 1000,
  currentText: 300,
  managerNotes: 2000,
  ownerNumbers: 1000,
  lastMonthNotes: 2000,
} as const;
