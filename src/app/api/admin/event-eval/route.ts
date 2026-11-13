import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { isAiConfigured } from "@/lib/auto/analyze";
import { acquireEvalLock, isEvalRunning, listEvalRuns, releaseEvalLock, saveEvalRun, type EvalResult } from "@/lib/event/evalStore";
import { EVENT_FIXTURES, FIXTURE_TODAY } from "@/lib/event/fixtures";
import { generatePlan, PLAN_MODEL } from "@/lib/event/plan";
import { PROMPTS } from "@/lib/event/prompts";
import { buildFacts, validateEventForm } from "@/lib/event/schema";
import { HttpError, assertSameOrigin, handleRouteError, jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";

/**
 * 관리자 "세트 기획 시험" (2026-11-13 사용자 지시, 관리자만).
 * GET  — 지난 시험 기록 10개 + 지금 돌고 있는지
 * POST — 고정 시험 입력 6개(lib/event/fixtures.ts, 기본 3 + 선택 항목 채운 3)로 세트 기획을 실제로 돌려 저장. 크레딧 없음, 원가 약 300원(6건).
 *        돌고 있는 동안은 잠금으로 다시 못 돌림 (사용자 지시 D). 하루 20번까지.
 */

export const maxDuration = 300;
const DAY = 24 * 60 * 60;

export async function GET() {
  try {
    await requireApiUser("manager");
    const [runs, running] = await Promise.all([listEvalRuns(10), isEvalRunning()]);
    return NextResponse.json({ ok: true, runs, running });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser("manager");
    if (!isAiConfigured()) return jsonError(503, "not_implemented", "AI 키가 아직 연결되지 않았어요.");
    const limit = await rateLimit("eventeval:global", 20, DAY);
    if (!limit.ok) throw new HttpError(429, "quota_exceeded", "시험은 하루 20번까지예요.");

    await acquireEvalLock(user.uid);
    try {
      const L = PROMPTS.ko;
      const t0 = Date.now();
      const results: EvalResult[] = await Promise.all(
        EVENT_FIXTURES.map(async (fx) => {
          const v = validateEventForm({ store: fx.store, event: fx.event }, FIXTURE_TODAY);
          if (!v.ok) return { fixtureId: fx.id, note: fx.note, ok: false, reason: "invalid_fixture", attempts: 0, failures: Object.values(v.errors), plan: null, costUsd: 0, ms: 0 };
          const run = await generatePlan({ country: "KR", language: "ko", industry: "beauty", facts: buildFacts(v.store, v.event), input: v.event, phoneDigits: v.store.phone });
          return {
            fixtureId: fx.id,
            note: fx.note,
            ok: run.ok,
            reason: run.ok ? "ok" : run.reason,
            attempts: run.attempts.length,
            // 통과했어도 첫 시도에서 떨어진 이유는 남긴다 (지시문 고칠 때 참고)
            failures: run.attempts.flatMap((a, i) => a.failures.map((f) => `${i + 1}차 · ${L.failureText(f)}`)),
            plan: run.ok ? run.plan : (run.last ?? null),
            costUsd: run.costUsd,
            ms: run.ms,
          };
        }),
      );
      const doc = { at: new Date().toISOString(), by: user.uid, promptVersion: L.PROMPT_VERSION, model: PLAN_MODEL, costUsd: results.reduce((n, r) => n + r.costUsd, 0), ms: Date.now() - t0, results };
      const id = await saveEvalRun(doc);
      return NextResponse.json({ ok: true, run: { id, ...doc } });
    } finally {
      await releaseEvalLock();
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
