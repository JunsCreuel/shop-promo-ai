import "server-only";
import { db } from "@/lib/firebase/admin";
import type { Onboarding } from "@/components/onboarding/questions";

/** 가입 후 질문 답 (서버 전용). onboarding/{uid} = { industry, shopName, volume, source, skipped, at } */
const COL = "onboarding";

export async function getOnboarding(uid: string): Promise<Onboarding | null> {
  const snap = await db.collection(COL).doc(uid).get();
  if (!snap.exists) return null;
  const d = snap.data() as Partial<Onboarding>;
  return { industry: d.industry ?? "", shopName: d.shopName ?? "", volume: d.volume ?? "", source: d.source ?? "", skipped: Boolean(d.skipped) };
}

export async function saveOnboarding(uid: string, o: Onboarding): Promise<void> {
  await db.collection(COL).doc(uid).set({ ...o, at: new Date().toISOString() });
}

/** 관리자 통계: 항목별 답 개수 */
export async function countOnboarding(field: "volume" | "source" | "industry", ids: string[]): Promise<Record<string, number>> {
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
