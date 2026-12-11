import "server-only";
import { generationSchema, type Generation, type PromptId } from "@/lib/types";
import { generationsCol } from "./collections";
import { parseWith } from "./parse";

/** shops/{shopId}/generations/{id} 저장소 (AI 생성 원본) */

function toGeneration(shopId: string, id: string, data: unknown): Generation {
  return parseWith(
    generationSchema,
    { ...(data as object), id },
    `shops/${shopId}/generations/${id}`,
  );
}

/** 최근 생성 기록. promptId 를 주면 그 작업만. */
export async function listGenerations(
  shopId: string,
  options: { promptId?: PromptId; limit?: number } = {},
): Promise<Generation[]> {
  let query = generationsCol(shopId).orderBy("createdAt", "desc");
  if (options.promptId)
    query = generationsCol(shopId)
      .where("promptId", "==", options.promptId)
      .orderBy("createdAt", "desc");
  const snap = await query.limit(options.limit ?? 20).get();
  return snap.docs.map((d) => toGeneration(shopId, d.id, d.data()));
}
