import "server-only";
import { visitSchema, type NewVisitInput, type Visit } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { visitsCol } from "./collections";
import { omitKeys, parseWith } from "./parse";

/** visits/{id} 저장소 (매니저 방문 기록) */

function toVisit(id: string, data: unknown): Visit {
  return parseWith(visitSchema, { ...(data as object), id }, `visits/${id}`);
}

export async function createVisit(input: NewVisitInput): Promise<Visit> {
  const ref = visitsCol().doc();
  const now = nowIso();
  const visit = toVisit(ref.id, { ...input, createdAt: now, updatedAt: now });
  await ref.set(omitKeys(visit, ["id"]));
  return visit;
}

/** 그 가게의 방문 기록, 최근 방문일 순. */
export async function listVisitsByShop(
  shopId: string,
  options: { limit?: number } = {},
): Promise<Visit[]> {
  const snap = await visitsCol()
    .where("shopId", "==", shopId)
    .orderBy("date", "desc")
    .limit(options.limit ?? 50)
    .get();
  return snap.docs.map((d) => toVisit(d.id, d.data()));
}
