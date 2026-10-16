import type { PromptConfig } from "../prompts";
import { validateAgainstSchema, type JsonSchemaNode } from "../schema";
import type { RawRunResult } from "./types";

/**
 * 응답 읽기 (engine-prompts.md "응답 처리 순서" 3번).
 * content 에서 type 이 text 인 블록을 찾아 JSON 으로 읽는다. 생각(thinking) 블록이 앞에 올 수 있다.
 * fallback 이 쓰이면 거절한 모델이 쓰던 글 다음에 fallback 블록이 오므로, 마지막 fallback 블록 뒤의 글만 읽는다.
 */
export function extractResponseText(content: ReadonlyArray<{ type: string; text?: string }>): string {
  let start = 0;
  content.forEach((block, i) => {
    if (block.type === "fallback") start = i + 1;
  });
  return content
    .slice(start)
    .flatMap((b) => (b.type === "text" && typeof b.text === "string" ? [b.text] : []))
    .join("");
}

/** 글 → JSON → 스키마 모양 확인 */
export function parseResponse(cfg: Pick<PromptConfig, "schema">, text: string): RawRunResult {
  if (!text) return { ok: false, reason: "no_text" };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
  const errors = validateAgainstSchema(cfg.schema as JsonSchemaNode, data);
  if (errors.length > 0) return { ok: false, reason: "schema_mismatch" };
  return { ok: true, data };
}
