import "server-only";
import { monthlySchema, type Monthly } from "@/lib/types";
import { monthlyCol } from "./collections";
import { parseWith } from "./parse";

/** shops/{shopId}/monthly/{yyyy-mm} 저장소 (프리미엄 월간 계획·리포트) */

function toMonthly(shopId: string, yearMonth: string, data: unknown): Monthly {
  return parseWith(
    monthlySchema,
    { ...(data as object), id: yearMonth, shopId },
    `shops/${shopId}/monthly/${yearMonth}`,
  );
}

/** 최근 달부터. */
export async function listMonthly(
  shopId: string,
  options: { limit?: number } = {},
): Promise<Monthly[]> {
  const snap = await monthlyCol(shopId)
    .orderBy("updatedAt", "desc")
    .limit(options.limit ?? 12)
    .get();
  return snap.docs
    .map((d) => toMonthly(shopId, d.id, d.data()))
    .sort((a, b) => b.id.localeCompare(a.id));
}
