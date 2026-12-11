import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";

/**
 * 누적 생성 횟수 — 첫 화면에 크게 (2026-12-02 대표 "누적 생성횟수 해서 사이트 첫면에 크게 박자, 지금까지 테스트로 생성한 누적횟수도 합치자").
 * stats/public 문서 하나:
 *   base     = 처음 한 번, 원가 기록(usage/{날짜}.cost.full.falImages — 2026-11-24부터, 손님 + 관리자 시험)을 더한 값
 *   counted  = 그 뒤로 그림 AI 가 홍보물 그림을 한 장 만들 때마다 +1 (손님 · 관리자 시험 모두)
 *   manual   = 관리자가 더한 장수 (원가 기록이 없던 2026-11-24 이전 · 관리자 시험 화면 분, fal 결제 내역 기준)
 * 보이는 수 = base + counted + manual. 지어낸 수가 아니라 실제로 만든 그림 장수만 (표시광고법 — 대표 문서 "숫자는 실제로 나온 것만").
 */
const DOC = () => db.collection("stats").doc("public");

/** 그림 한 장(또는 n장) 만들었을 때 — 실패해도 본 작업은 그대로 */
export async function bumpGenerated(n = 1): Promise<void> {
  if (!n) return;
  try {
    await DOC().set({ counted: FieldValue.increment(n) }, { merge: true });
  } catch (err) {
    console.warn("[stats] 누적 생성 기록 실패", err instanceof Error ? err.message : "");
  }
}

/** 처음 한 번: 원가 기록에 남은 그림 장수를 base 로 */
async function seedBase(): Promise<number> {
  const days = await db.collection("usage").get();
  let sum = 0;
  for (const d of days.docs) {
    const v = d.get("cost.full.falImages");
    if (typeof v === "number") sum += v;
  }
  await DOC().set({ base: sum, seededAt: new Date() }, { merge: true });
  return sum;
}

export type GeneratedCount = { total: number; base: number; counted: number; manual: number };

let cache: { at: number; value: GeneratedCount } | null = null;
const TTL = 5 * 60 * 1000;

/** 첫 화면용 (5분 캐시). 읽기 실패면 null — 화면은 숫자 줄을 숨긴다 */
export async function getGenerated(fresh = false): Promise<GeneratedCount | null> {
  if (!fresh && cache && Date.now() - cache.at < TTL) return cache.value;
  try {
    const snap = await DOC().get();
    const base =
      typeof snap.get("base") === "number" ? (snap.get("base") as number) : await seedBase();
    const counted = Number(snap.get("counted") ?? 0) || 0;
    const manual = Number(snap.get("manual") ?? 0) || 0;
    const value = { total: base + counted + manual, base, counted, manual };
    cache = { at: Date.now(), value };
    return value;
  } catch (err) {
    console.warn("[stats] 누적 생성 읽기 실패", err instanceof Error ? err.message : "");
    return null;
  }
}

/** 관리자: 원가 기록 이전 분을 더한 장수로 정함 (덮어쓰기) */
export async function setManual(n: number): Promise<void> {
  await DOC().set({ manual: Math.max(0, Math.round(n)), manualAt: new Date() }, { merge: true });
  cache = null;
}
