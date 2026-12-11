import "server-only";
import { db } from "@/lib/firebase/admin";
import type { Onboarding } from "@/components/onboarding/questions";

/** 가입 후 질문 답 (서버 전용). onboarding/{uid} = { who, industry, shopName, volume, source, skipped, at } (who 는 2026-11-18 부터, 예전 답은 빈 값) */
const COL = "onboarding";

export async function getOnboarding(uid: string): Promise<Onboarding | null> {
  const snap = await db.collection(COL).doc(uid).get();
  if (!snap.exists) return null;
  const d = snap.data() as Partial<Onboarding>;
  return {
    who: d.who ?? "",
    industry: d.industry ?? "",
    shopName: d.shopName ?? "",
    volume: d.volume ?? "",
    source: d.source ?? "",
    skipped: Boolean(d.skipped),
  };
}

export async function saveOnboarding(uid: string, o: Onboarding): Promise<void> {
  await db
    .collection(COL)
    .doc(uid)
    .set({ ...o, at: new Date().toISOString() });
}

/** 관리자 통계: 항목별 답 개수 */
export async function countOnboarding(
  field: "who" | "volume" | "source" | "industry",
  ids: string[],
): Promise<Record<string, number>> {
  const col = db.collection(COL);
  const out: Record<string, number> = {};
  await Promise.all(
    ids.map(async (id) => {
      try {
        out[id] = (await col.where(field, "==", id).count().get()).data().count;
      } catch {
        out[id] = 0;
      }
    }),
  );
  return out;
}
