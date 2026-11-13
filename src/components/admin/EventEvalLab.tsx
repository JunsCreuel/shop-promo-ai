"use client";

import { useCallback, useEffect, useState } from "react";
import { PlanView } from "@/components/event/PlanView";
import type { EvalRun } from "@/lib/event/evalStore";

/**
 * 관리자 "세트 기획 시험" (2026-11-13). 고정 시험 입력 3개로 세트 기획을 돌리고, 지난 결과와 나란히 비교한다.
 * 한 번 누르면 끝날 때까지 버튼이 잠긴다 (서버도 잠금으로 한 번 더 막음).
 */

const won = (usd: number) => `약 ${Math.round(usd * 1400).toLocaleString("ko-KR")}원`;
const when = (iso: string) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function EventEvalLab() {
  const [runs, setRuns] = useState<EvalRun[]>([]);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [a, setA] = useState(0);
  const [b, setB] = useState(1);

  const load = useCallback(
    () =>
      fetch("/api/admin/event-eval")
        .then((r) => r.json())
        .then((j: { ok?: boolean; runs?: EvalRun[]; running?: boolean; message?: string }) => {
          if (!j.ok) return setMsg(j.message ?? "기록을 불러오지 못했어요.");
          setRuns(j.runs ?? []);
          setRunning(Boolean(j.running));
        })
        .catch(() => setMsg("기록을 불러오지 못했어요.")),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  async function run() {
    if (running) return;
    setRunning(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/event-eval", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!j.ok) setMsg(j.message ?? "시험을 돌리지 못했어요.");
      setA(0);
      setB(1);
      await load();
    } finally {
      setRunning(false);
    }
  }

  const ra = runs[a];
  const rb = runs[b];
  const pick = (v: number, set: (n: number) => void, label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted">{label}</span>
      <select value={v} onChange={(e) => set(Number(e.target.value))} className="h-9 rounded-btn border border-line bg-white px-2 text-sm">
        {runs.map((r, i) => (
          <option key={r.id} value={i}>
            {when(r.at)} · {r.promptVersion} · 통과 {r.results.filter((x) => x.ok).length}/{r.results.length}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-8">
      <section className="space-y-3 rounded-card border border-line p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void run()} disabled={running} aria-busy={running} className="press inline-flex h-11 items-center gap-2 rounded-btn bg-brand-700 px-6 text-base font-bold text-white hover:bg-brand-800 disabled:bg-brand-300">
            {running && <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
            {running ? "시험 중…" : "시험 돌리기"}
          </button>
          <span className="text-sm text-muted">고정 입력 6개 · 약 300원 · 1분 안팎</span>
        </div>
        {msg && (
          <p role="alert" className="text-sm text-red-600">
            {msg}
          </p>
        )}
      </section>

      {runs.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-4">
            {pick(a, setA, "왼쪽")}
            {runs.length > 1 && pick(b, setB, "오른쪽")}
          </div>
          {(ra?.results ?? []).map((res, i) => {
            // 같은 입력이 없으면(예: 새로 더한 "-full") 기본 입력의 결과와 짝지어 본다
            const other = rb && rb.id !== ra.id ? (rb.results.find((x) => x.fixtureId === res.fixtureId) ?? rb.results.find((x) => x.fixtureId === res.fixtureId.replace(/-full$/, ""))) : undefined;
            return (
              <div key={res.fixtureId} className="space-y-3 border-t border-line-soft pt-6">
                <h2 className="text-base font-bold">
                  {i + 1}. {res.fixtureId} <span className="ml-1 text-sm font-medium text-muted">{res.note}</span>
                </h2>
                <div className={`grid gap-4 ${other ? "md:grid-cols-2" : ""}`}>
                  <Result r={res} run={ra} />
                  {other && rb && <Result r={other} run={rb} label={other.fixtureId !== res.fixtureId ? other.fixtureId : undefined} />}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

function Result({ r, run, label }: { r: EvalRun["results"][number]; run: EvalRun; label?: string }) {
  return (
    <div className="min-w-0 space-y-3">
      {label && <p className="text-xs text-muted">비교: {label}</p>}
      <p className="text-sm">
        <b className={r.ok ? "text-ink" : "text-red-600"}>{r.ok ? "통과" : `실패 (${r.reason})`}</b>
        <span className="ml-2 text-muted">
          {run.promptVersion} · {r.attempts}번 호출 · {won(r.costUsd)} · {(r.ms / 1000).toFixed(1)}초
        </span>
      </p>
      {r.failures.length > 0 && (
        <ul className="space-y-1 rounded-card bg-subtle p-3 text-sm text-body">
          {r.failures.map((f, i) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
      )}
      {r.plan && <PlanView plan={r.plan as Record<string, Record<string, unknown>>} compact />}
    </div>
  );
}
