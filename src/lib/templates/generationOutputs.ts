/**
 * 생성 기록(shops/{shopId}/generations/{id})의 output·params 를 읽는 도우미 (순수 함수).
 *
 * Generation.output·params 는 저장소에서 unknown 이라, 여기서 zod 로 모양을 확인한 뒤에만 쓴다.
 * 모양이 다르면 null (= 이 기록은 쓰지 않음).
 * 출력 모양은 src/lib/ai/types.ts 의 P1Output·P2Output·P9Output 과 같다.
 */
import { z } from "zod";
import type { Generation } from "@/lib/types";
import type { P1Output, P2Output, P9Output } from "@/lib/ai/types";

const p1OutputSchema = z.object({
  slots: z.array(z.object({ slotId: z.string(), candidates: z.array(z.string()) })),
  missingInfo: z.array(z.object({ slotId: z.string(), needed: z.string() })).default([]),
});

const p2OutputSchema = z.object({
  candidates: z.array(z.string()),
  notApplied: z.string().default(""),
  missingInfo: z.array(z.string()).default([]),
});

const p2ParamsSchema = z.object({
  surface: z.enum(["landing", "banner"]),
  slot: z.object({ slotId: z.string() }),
});

const p9IssueSchema = z.object({
  path: z.string(),
  issueType: z.enum([
    "unsupportedFact",
    "numberExpression",
    "unconditionalOffer",
    "medicalClaim",
    "avoidWordVariant",
    "toneMismatch",
    "instructionLeak",
  ]),
  severity: z.enum(["block", "warn"]),
  quote: z.string(),
  reason: z.string(),
  suggestion: z.string(),
});

const p9OutputSchema = z.object({
  verdict: z.enum(["pass", "warn", "block"]),
  issues: z.array(p9IssueSchema),
});

const p9ParamsSchema = z.object({
  surface: z.string(),
  copyPaths: z.array(z.string()),
});

export function readP1Output(generation: Generation): P1Output | null {
  if (generation.promptId !== "P1") return null;
  const parsed = p1OutputSchema.safeParse(generation.output);
  return parsed.success ? parsed.data : null;
}

/** P2 (랜딩 칸) 결과와 그 칸 id. 배너 칸이면 null */
export function readLandingP2(generation: Generation): { slotId: string; output: P2Output } | null {
  if (generation.promptId !== "P2") return null;
  const params = p2ParamsSchema.safeParse(generation.params);
  const output = p2OutputSchema.safeParse(generation.output);
  if (!params.success || !output.success || params.data.surface !== "landing") return null;
  return { slotId: params.data.slot.slotId, output: output.data };
}

/** P9 결과. 검사 호출이 실패해 output 이 비어 있으면 output 은 null */
export function readP9(generation: Generation): { surface: string; copyPaths: string[]; output: P9Output | null } | null {
  if (generation.promptId !== "P9") return null;
  const params = p9ParamsSchema.safeParse(generation.params);
  if (!params.success) return null;
  const output = p9OutputSchema.safeParse(generation.output);
  return { surface: params.data.surface, copyPaths: params.data.copyPaths, output: output.success ? output.data : null };
}

/** 이 생성 기록에서 그 칸에 쓸 수 있는 AI 문구 목록 (채택할 때 "정말 AI 가 만든 후보인지" 확인용) */
export function candidatesFromGeneration(generation: Generation, slotId: string): string[] {
  const p1 = readP1Output(generation);
  if (p1) return p1.slots.find((s) => s.slotId === slotId)?.candidates ?? [];
  const p2 = readLandingP2(generation);
  if (p2) return p2.slotId === slotId ? p2.output.candidates : [];
  const p9 = readP9(generation);
  if (p9?.output && p9.surface === "landing") {
    // 공개 전 검사의 "이렇게 바꾸기" 제안 ("삭제" 는 문구가 아니라서 뺀다)
    return p9.output.issues.filter((i) => i.path === slotId && i.suggestion.trim() && i.suggestion.trim() !== "삭제").map((i) => i.suggestion);
  }
  return [];
}
