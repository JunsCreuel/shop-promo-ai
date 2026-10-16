import "server-only";
import { visitSchema, type NewVisitInput, type Visit } from "@/lib/types";
import { db } from "@/lib/firebase/admin";
import { nowIso } from "@/lib/utils/time";
import { visitsCol } from "./collections";
import { omitKeys, parseWith, withoutUndefined } from "./parse";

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

export async function getVisit(visitId: string): Promise<Visit | null> {
  const snap = await visitsCol().doc(visitId).get();
  return snap.exists ? toVisit(snap.id, snap.data()) : null;
}

/** 그 가게의 방문 기록, 최근 방문일 순. */
export async function listVisitsByShop(shopId: string, options: { limit?: number } = {}): Promise<Visit[]> {
  const snap = await visitsCol()
    .where("shopId", "==", shopId)
    .orderBy("date", "desc")
    .limit(options.limit ?? 50)
    .get();
  return snap.docs.map((d) => toVisit(d.id, d.data()));
}

/** 모든 방문 기록 (매니저 대시보드에서 가게별 다음 방문일을 볼 때). 최근 것부터. */
export async function listRecentVisits(options: { limit?: number } = {}): Promise<Visit[]> {
  const snap = await visitsCol().orderBy("date", "desc").limit(options.limit ?? 200).get();
  return snap.docs.map((d) => toVisit(d.id, d.data()));
}

export async function updateVisit(
  visitId: string,
  patch: Partial<Omit<NewVisitInput, "shopId" | "managerUid">>,
): Promise<Visit> {
  const ref = visitsCol().doc(visitId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error(`[db] 방문 기록을 찾을 수 없어요: ${visitId}`);
    const current = toVisit(snap.id, snap.data());
    const merged = toVisit(visitId, { ...current, ...withoutUndefined(patch), updatedAt: nowIso() });
    tx.set(ref, omitKeys(merged, ["id"]));
    return merged;
  });
}

export async function deleteVisit(visitId: string): Promise<void> {
  await visitsCol().doc(visitId).delete();
}
