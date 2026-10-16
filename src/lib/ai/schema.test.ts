import { describe, expect, it } from "vitest";
import { PROMPT_IDS } from "@/lib/types";
import { PROMPTS } from "./prompts";
import { lintOutputSchema, validateAgainstSchema, type JsonSchemaNode } from "./schema";

/**
 * 스키마 CI 검사 (engine-prompts.md "호출 설정"):
 * minLength·maxLength·minimum·maximum·minItems 같은 제약과 재귀 구조가 없고,
 * 모든 object 에 additionalProperties: false 와 모든 필드의 required 가 있어야 한다.
 */

describe("출력 스키마 CI 규칙", () => {
  it.each(PROMPT_IDS)("%s 스키마가 규칙을 지킨다", (id) => {
    expect(lintOutputSchema(PROMPTS[id].schema as JsonSchemaNode)).toEqual([]);
  });

  it("규칙을 어긴 스키마는 잡아낸다", () => {
    const bad: JsonSchemaNode = {
      type: "object",
      properties: {
        a: { type: "string", maxLength: 10 },
        b: { type: "array", items: { type: "string" }, minItems: 1 },
        c: { type: "object", properties: { d: { type: "integer", minimum: 0 } }, required: [] },
        e: { $ref: "#" },
      },
      required: ["a"],
    };
    const problems = lintOutputSchema(bad);
    expect(problems.join("\n")).toContain("maxLength");
    expect(problems.join("\n")).toContain("minItems");
    expect(problems.join("\n")).toContain("minimum");
    expect(problems.join("\n")).toContain("$ref");
    expect(problems.join("\n")).toContain("additionalProperties");
    expect(problems.join("\n")).toContain("$.b: required 에 없어요");
    expect(problems.join("\n")).toContain("$.c.d: required 에 없어요");
  });
});

describe("validateAgainstSchema", () => {
  const schema = PROMPTS.P2.schema as JsonSchemaNode;
  it("맞는 값은 통과", () => {
    expect(validateAgainstSchema(schema, { candidates: ["a"], notApplied: "", missingInfo: [] })).toEqual([]);
  });
  it("빠진 필드·없는 필드·틀린 type 을 잡는다", () => {
    expect(validateAgainstSchema(schema, { candidates: [1], notApplied: "", extra: 1 })).toEqual([
      "$.missingInfo: 빠졌어요",
      "$.candidates[0]: 글자가 아니에요",
      "$.extra: 없는 필드예요",
    ]);
  });
  it("enum 과 date 형식을 본다", () => {
    const p10 = PROMPTS.P10.schema as JsonSchemaNode;
    expect(validateAgainstSchema(p10, { sentiment: "angry", candidates: [], ownerNote: "", notApplied: "" })).toEqual([
      "$.sentiment: 정해진 값이 아니에요",
    ]);
    const date: JsonSchemaNode = { type: "string", format: "date" };
    expect(validateAgainstSchema(date, "2026-11-03")).toEqual([]);
    expect(validateAgainstSchema(date, "11월 3일")).toHaveLength(1);
  });
});
