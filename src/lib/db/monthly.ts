import "server-only";
import { monthlySchema, type Monthly, type MonthlyUpdate } from "@/lib/types";
import { nowIso } from "@/lib/utils/time";
import { monthlyCol } from "./collections";
import { omitKeys, parseWith, withoutUndefined } from "./parse";
import { db } from "@/lib/firebase/admin";

/** shops/{shopId}/monthly/{yyyy-mm} 저장소 (프리미엄 월간 계획·리포트) */

function toMonthly(shopId: string, yearMonth: string, data: unknown): Monthly {
  return parseWith(monthlySchema, { ...(data as object), id: yearMonth, shopId }, `shops/${shopId}/monthly/${yearMonth}`);
}

export async function getMonthly(shopId: string, yearMonth: string): Promise<Monthly | null> {
  const snap = await monthlyCol(shopId).doc(yearMonth).get();
  return snap.exists ? toMonthly(shopId, yearMonth, snap.data()) : null;
}

/** 그 달 문서를 만들거나 고친다. 지금 값과 합쳐 전체를 검사한다. */
export async function upsertMonthly(
  shopId: string,
  yearMonth: string,
  patch: MonthlyUpdate,
  updatedByUid: string,
): Promise<Monthly> {
  const ref = monthlyCol(shopId).doc(yearMonth);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists ? snap.data() : {};
    const merged = toMonthly(shopId, yearMonth, {
      ...current,
      ...withoutUndefined(patch),
      updatedByUid,
      updatedAt: nowIso(),
    });
    tx.set(ref, omitKeys(merged, ["id"]));
    return merged;
  });
}

/** 최근 달부터. */
export async function listMonthly(shopId: string, options: { limit?: number } = {}): Promise<Monthly[]> {
  const snap = await monthlyCol(shopId).orderBy("updatedAt", "desc").limit(options.limit ?? 12).get();
  return snap.docs.map((d) => toMonthly(shopId, d.id, d.data())).sort((a, b) => b.id.localeCompare(a.id));
}
