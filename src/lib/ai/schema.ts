/**
 * 출력 JSON 스키마 도우미 (순수 함수).
 *
 * 1) lintOutputSchema: 문서 "호출 설정"의 CI 규칙 — 지원하지 않는 제약(minLength, maxItems 등)과 재귀가 없고,
 *    모든 object 에 additionalProperties: false 와 모든 필드의 required 가 있는지.
 * 2) validateAgainstSchema: 받은 JSON 이 스키마 모양과 맞는지 (structured outputs 가 보장하지만 mock·만일을 위해
 *    서버가 한 번 더 본다). 우리 스키마가 쓰는 키워드(type, properties, required, items, enum, format)만 안다.
 */

export type JsonSchemaNode = {
  type?: string;
  properties?: Record<string, JsonSchemaNode>;
  required?: string[];
  additionalProperties?: boolean;
  items?: JsonSchemaNode;
  enum?: unknown[];
  format?: string;
  [key: string]: unknown;
};

/** 스키마에 넣으면 안 되는 키워드 (structured outputs 로 그대로 보내면 빼 준다고 기대할 수 없음) */
export const FORBIDDEN_SCHEMA_KEYWORDS = [
  "minLength",
  "maxLength",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
  "minItems",
  "maxItems",
  "uniqueItems",
  "minProperties",
  "maxProperties",
  "pattern",
  "patternProperties",
  // 재귀 구조
  "$ref",
  "$defs",
  "definitions",
  "$recursiveRef",
  "$dynamicRef",
] as const;

const ALLOWED_KEYWORDS = new Set(["type", "properties", "required", "additionalProperties", "items", "enum", "format", "description"]);

/** CI 검사: 문제 목록 (빈 배열이면 통과) */
export function lintOutputSchema(schema: JsonSchemaNode, path = "$"): string[] {
  const problems: string[] = [];
  for (const key of Object.keys(schema)) {
    if ((FORBIDDEN_SCHEMA_KEYWORDS as readonly string[]).includes(key)) problems.push(`${path}: 쓰면 안 되는 키워드 ${key}`);
    else if (!ALLOWED_KEYWORDS.has(key)) problems.push(`${path}: 모르는 키워드 ${key}`);
  }
  if (schema.type === "object") {
    const props = schema.properties ?? {};
    if (schema.additionalProperties !== false) problems.push(`${path}: additionalProperties: false 가 없어요`);
    const required = schema.required ?? [];
    const keys = Object.keys(props);
    for (const key of keys) if (!required.includes(key)) problems.push(`${path}.${key}: required 에 없어요`);
    for (const key of required) if (!keys.includes(key)) problems.push(`${path}: required 의 ${key} 가 properties 에 없어요`);
    for (const [key, child] of Object.entries(props)) problems.push(...lintOutputSchema(child, `${path}.${key}`));
  } else if (schema.type === "array") {
    if (!schema.items) problems.push(`${path}: items 가 없어요`);
    else problems.push(...lintOutputSchema(schema.items, `${path}[]`));
  } else if (!["string", "integer", "number", "boolean"].includes(String(schema.type))) {
    problems.push(`${path}: type 이 이상해요 (${String(schema.type)})`);
  }
  if (schema.format !== undefined && schema.format !== "date") problems.push(`${path}: format 은 date 만 써요`);
  return problems;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 값이 스키마와 맞는지. 맞지 않는 곳 목록 (빈 배열이면 맞음) */
export function validateAgainstSchema(schema: JsonSchemaNode, value: unknown, path = "$"): string[] {
  const errors: string[] = [];
  switch (schema.type) {
    case "object": {
      if (typeof value !== "object" || value === null || Array.isArray(value)) return [`${path}: object 가 아니에요`];
      const record = value as Record<string, unknown>;
      const props = schema.properties ?? {};
      for (const key of schema.required ?? []) if (!(key in record)) errors.push(`${path}.${key}: 빠졌어요`);
      for (const key of Object.keys(record)) {
        if (!(key in props)) {
          if (schema.additionalProperties === false) errors.push(`${path}.${key}: 없는 필드예요`);
          continue;
        }
        errors.push(...validateAgainstSchema(props[key], record[key], `${path}.${key}`));
      }
      return errors;
    }
    case "array": {
      if (!Array.isArray(value)) return [`${path}: 배열이 아니에요`];
      value.forEach((item, i) => errors.push(...validateAgainstSchema(schema.items ?? {}, item, `${path}[${i}]`)));
      return errors;
    }
    case "string":
      if (typeof value !== "string") return [`${path}: 글자가 아니에요`];
      if (schema.format === "date" && !DATE.test(value)) errors.push(`${path}: 날짜(YYYY-MM-DD)가 아니에요`);
      break;
    case "integer":
      if (typeof value !== "number" || !Number.isInteger(value)) return [`${path}: 정수가 아니에요`];
      break;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) return [`${path}: 숫자가 아니에요`];
      break;
    case "boolean":
      if (typeof value !== "boolean") return [`${path}: true/false 가 아니에요`];
      break;
    default:
      return [`${path}: 스키마 type 을 모르겠어요`];
  }
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: 정해진 값이 아니에요`);
  return errors;
}
