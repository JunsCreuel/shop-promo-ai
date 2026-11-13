import "server-only";
import { db } from "@/lib/firebase/admin";
import { HttpError } from "@/lib/http";

/**
 * 관리자 "세트 기획 시험" 기록 (2026-11-13 사용자 지시: 지시문을 고칠 때마다 고정 시험 입력 3개로 다시 돌려 결과를 비교).
 *   eventPlanEvals/{id} = { at, by, promptVersion, model, costUsd, ms, results: [고정 입력마다 결과] }
 *   evalLocks/eventPlan = 돌고 있는 동안만 있는 잠금 (한 번 누르면 끝날 때까지 다시 못 돌림, 사용자 지시 D)
 */

const RUNS = "eventPlanEvals";
const LOCK = db.collection("evalLocks").doc("eventPlan");
/** 잠금이 이보다 오래되면 (서버가 중간에 멈춘 경우) 풀린 것으로 본다 */
const LOCK_MS = 6 * 60_000;

export type EvalResult = {
  fixtureId: string;
  note: string;
  ok: boolean;
  reason: string;
  attempts: number;
  failures: string[];
  plan: Record<string, unknown> | null;
  costUsd: number;
  ms: number;
};

export type EvalRun = { id: string; at: string; by: string; promptVersion: string; model: string; costUsd: number; ms: number; results: EvalResult[] };

export async function acquireEvalLock(uid: string): Promise<void> {
  const now = Date.now();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(LOCK);
    const started = snap.exists ? Number((snap.data() as { startedAt?: number }).startedAt ?? 0) : 0;
    if (snap.exists && now - started < LOCK_MS) throw new HttpError(409, "conflict", "시험이 이미 돌고 있어요. 끝나면 다시 눌러 주세요.");
    tx.set(LOCK, { startedAt: now, by: uid });
  });
}

export async function releaseEvalLock(): Promise<void> {
  await LOCK.delete().catch(() => undefined);
}

export async function isEvalRunning(): Promise<boolean> {
  const snap = await LOCK.get();
  return snap.exists && Date.now() - Number((snap.data() as { startedAt?: number }).startedAt ?? 0) < LOCK_MS;
}

export async function saveEvalRun(run: Omit<EvalRun, "id">): Promise<string> {
  const ref = await db.collection(RUNS).add(run);
  return ref.id;
}

export async function listEvalRuns(limit = 10): Promise<EvalRun[]> {
  const snap = await db.collection(RUNS).orderBy("at", "desc").limit(limit).get();
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EvalRun, "id">) }));
}
