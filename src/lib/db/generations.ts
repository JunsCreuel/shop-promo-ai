import "server-only";
import { generationSchema, type Generation, type NewGenerationInput, type PromptId } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { generationsCol } from "./collections";
import { omitKeys, parseWith, withoutUndefined } from "./parse";

/** shops/{shopId}/generations/{id} 저장소 (AI 생성 원본) */

function toGeneration(shopId: string, id: string, data: unknown): Generation {
  return parseWith(generationSchema, { ...(data as object), id }, `shops/${shopId}/generations/${id}`);
}

export async function createGeneration(shopId: string, input: NewGenerationInput): Promise<Generation> {
  const ref = generationsCol(shopId).doc();
  const generation = toGeneration(shopId, ref.id, { ...input, createdAt: nowIso() });
  await ref.set(omitKeys(generation, ["id"]));
  return generation;
}

export async function getGeneration(shopId: string, generationId: string): Promise<Generation | null> {
  const snap = await generationsCol(shopId).doc(generationId).get();
  return snap.exists ? toGeneration(shopId, snap.id, snap.data()) : null;
}

/** 최근 생성 기록. promptId 를 주면 그 작업만. */
export async function listGenerations(
  shopId: string,
  options: { promptId?: PromptId; limit?: number } = {},
): Promise<Generation[]> {
  let query = generationsCol(shopId).orderBy("createdAt", "desc");
  if (options.promptId) query = generationsCol(shopId).where("promptId", "==", options.promptId).orderBy("createdAt", "desc");
  const snap = await query.limit(options.limit ?? 20).get();
  return snap.docs.map((d) => toGeneration(shopId, d.id, d.data()));
}

export async function updateGeneration(
  shopId: string,
  generationId: string,
  patch: Partial<Pick<Generation, "p9Status" | "warnings" | "aiUsageIds" | "output">>,
): Promise<void> {
  await generationsCol(shopId).doc(generationId).update(withoutUndefined(patch));
}
