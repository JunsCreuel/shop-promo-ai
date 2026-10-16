import "server-only";
import { aiUsageSchema, type AiUsage, type NewAiUsageInput, type PromptId, type TriggeredBy } from "@/lib/types";
import { aiUsageCol } from "./collections";
import { omitKeys, parseWith } from "./parse";

/**
 * aiUsage/{id} 저장소. 모든 AI 호출을 하나씩 남긴다 (오류 포함).
 * 생성 횟수 세기는 src/lib/quota (모듈 A) 가 countAiUsage() 로 한다.
 */

function toAiUsage(id: string, data: unknown): AiUsage {
  return parseWith(aiUsageSchema, { ...(data as object), id }, `aiUsage/${id}`);
}

export async function recordAiUsage(input: NewAiUsageInput): Promise<string> {
  const ref = aiUsageCol().doc();
  const usage = toAiUsage(ref.id, input);
  await ref.set(omitKeys(usage, ["id"]));
  return ref.id;
}

export interface AiUsageQuery {
  shopId: string;
  /** 시작 시각 (포함, ISO) */
  start: string;
  /** 끝 시각 (미포함, ISO) */
  end: string;
  /** true 면 횟수에 넣은 호출만, false 면 넣지 않은 호출만 */
  countedToQuota?: boolean;
  /** 이 작업들만 (예: ["P5.intro", "P5.news"]) */
  promptIds?: PromptId[];
  triggeredBy?: TriggeredBy;
}

/** 조건에 맞는 aiUsage 문서 목록 (기간 안). */
export async function listAiUsage(query: AiUsageQuery): Promise<AiUsage[]> {
  let q = aiUsageCol().where("shopId", "==", query.shopId);
  if (query.countedToQuota !== undefined) q = q.where("countedToQuota", "==", query.countedToQuota);
  const snap = await q.where("createdAt", ">=", query.start).where("createdAt", "<", query.end).get();
  return snap.docs
    .map((d) => toAiUsage(d.id, d.data()))
    .filter((u) => !query.promptIds || query.promptIds.includes(u.promptId))
    .filter((u) => !query.triggeredBy || u.triggeredBy === query.triggeredBy);
}

/** 조건에 맞는 호출 수. */
export async function countAiUsage(query: AiUsageQuery): Promise<number> {
  return (await listAiUsage(query)).length;
}
