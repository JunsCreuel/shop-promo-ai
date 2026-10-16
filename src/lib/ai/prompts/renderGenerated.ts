import { createHash } from "node:crypto";
import { SPEC_PROMPT_IDS, type ParsedSpec } from "./parseSpec";

/**
 * 문서에서 읽은 내용(ParsedSpec) → generated.ts 파일 글.
 * scripts/extract-prompts.ts 가 파일을 쓰고, prompts.fidelity.test.ts 가 같은 결과인지 비교한다.
 */

export function contentHash(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
}

export function renderGenerated(spec: ParsedSpec): string {
  const lines: string[] = [];
  lines.push("/**");
  lines.push(" * 자동으로 만든 파일이에요. 직접 고치지 마세요.");
  lines.push(" * 만든 방법: npx tsx scripts/extract-prompts.ts (기준: docs/design/engine-prompts.md)");
  lines.push(" * 문서의 ```text / ```json 블록을 한 글자도 바꾸지 않고 옮긴 것이에요.");
  lines.push(" */");
  lines.push("");
  lines.push('import type { SpecPrompt, SpecPromptId } from "./parseSpec";');
  lines.push("");
  lines.push("/** P0 공통 시스템 프롬프트 (system 블록 1) */");
  lines.push(`export const P0_COMMON: string = ${JSON.stringify(spec.p0)};`);
  lines.push("");
  lines.push("/** 작업별 지시문(system 블록 2)·사용자 메시지 템플릿·출력 스키마·호출 설정 */");
  lines.push("export const GENERATED_PROMPTS: Record<SpecPromptId, SpecPrompt> = {");
  for (const id of SPEC_PROMPT_IDS) {
    const p = spec.prompts[id];
    lines.push(`  ${JSON.stringify(id)}: {`);
    lines.push(`    task: ${JSON.stringify(p.task)},`);
    lines.push(`    userTemplate: ${JSON.stringify(p.userTemplate)},`);
    lines.push(`    schema: ${JSON.stringify(p.schema, null, 2).split("\n").join("\n    ")},`);
    lines.push(`    call: ${JSON.stringify(p.call)},`);
    lines.push("  },");
  }
  lines.push("};");
  lines.push("");
  lines.push("/** 글 내용의 지문(sha256 앞 16자리). 버전을 올리지 않고 글이 바뀌었는지 테스트가 확인한다. */");
  lines.push("export const GENERATED_HASHES = {");
  lines.push(`  P0: ${JSON.stringify(contentHash(spec.p0))},`);
  for (const id of SPEC_PROMPT_IDS) {
    const p = spec.prompts[id];
    const value = { task: contentHash(p.task), userTemplate: contentHash(p.userTemplate), schema: contentHash(JSON.stringify(p.schema)) };
    lines.push(`  ${JSON.stringify(id)}: ${JSON.stringify(value)},`);
  }
  lines.push("} as const;");
  lines.push("");
  return lines.join("\n");
}

