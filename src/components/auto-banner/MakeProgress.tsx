"use client";

import { useEffect, useState } from "react";
import { elapsedLabel, makeStages, type Step } from "./makeSteps";

/**
 * 만드는 과정 보여 주기 (2026-11-19 사용자 지시): 만들기를 누른 뒤 "PROMO가 제작 중…" 한 줄 대신
 * 위에 적은 내용 한 줄 + 흐르는 시간, 아래에 실제로 끝난 단계만 체크되는 목록 (단계 계산은 makeSteps.ts).
 * 다 끝나면 한 줄로 접히고 걸린 시간에서 멈춘다.
 */
function Mark({
  state,
  accent = false,
}: {
  state: Step["state"];
  /** 위 세 칸의 지금 단계 = 주황 (P-020 D) */ accent?: boolean;
}) {
  if (state === "done")
    return (
      <span
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-white"
        aria-hidden
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
    );
  if (state === "doing")
    return (
      <span
        className={`inline-block h-5 w-5 shrink-0 animate-spin rounded-full border-2 ${accent ? "border-brand-100 border-t-brand-500" : "border-line border-t-ink"}`}
        aria-hidden
      />
    );
  if (state === "fail")
    return (
      <span
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-danger/10 text-xs font-bold text-danger"
        aria-hidden
      >
        !
      </span>
    );
  // 손님 차례: 도는 표시 대신 가운데 점 (기다리는 게 아니라 고를 차례)
  if (state === "ask")
    return (
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${accent ? "border-brand-500" : "border-ink"}`}
        aria-hidden
      >
        <span className={`h-2 w-2 rounded-full ${accent ? "bg-brand-500" : "bg-ink"}`} />
      </span>
    );
  return <span className="h-5 w-5 shrink-0 rounded-full border-2 border-line" aria-hidden />;
}

const TEXT: Record<Step["state"], string> = {
  done: "text-body",
  doing: "font-semibold text-ink",
  wait: "text-faint",
  fail: "text-danger",
  ask: "font-semibold text-ink",
};

/** onRetry: 문구·배치를 정하지 못해 그리기를 시작하지 못했을 때 "다시 시도" (P-013 점검: 시간이 0:00 에서 멈추고 다음 길이 없었음) */
/** pausedAt: 손님이 사진·글을 고르는 동안 시계를 멈춘 시각 (P-018 B9: 분석 → 사진 → 디자인을 한 시계로, 고른 뒤에는 멈춘 자리부터) */
export function MakeProgress({
  summary,
  startedAt,
  pausedAt,
  steps,
  onRetry,
  failMsg,
}: {
  summary: string;
  startedAt: number;
  pausedAt?: number;
  steps: Step[];
  onRetry?: () => void;
  failMsg?: string;
}) {
  const paused = pausedAt !== undefined;
  const running =
    !paused && steps.some((s) => s.state === "doing" || s.sub?.some((x) => x.state === "doing"));
  const planFailed = steps.some((s) => s.id === "plan" && s.state === "fail");
  const [now, setNow] = useState(() => Date.now());
  // 자세한 단계 목록은 접어 두고 위 세 칸만 (P-020 B, 대표 문서 "젠스파크처럼 깔끔하게")
  const [open, setOpen] = useState(false);
  const stages = makeStages(steps);
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [running]);
  const last = steps[steps.length - 1];

  return (
    <section className="rounded-card border border-line bg-white" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${running ? "animate-pulse bg-brand-500" : "bg-ink"}`}
            aria-hidden
          />
          <span className="truncate">{summary}</span>
        </span>
        <span
          className={`text-sm tabular-nums ${planFailed && !running ? "text-danger" : "text-muted"}`}
        >
          {paused ? (
            <>
              고르는 중 ·{" "}
              <b className="font-semibold text-ink">{elapsedLabel(pausedAt - startedAt)}</b>
            </>
          ) : running ? (
            <>
              만드는 중 · <b className="font-semibold text-ink">{elapsedLabel(now - startedAt)}</b>
            </>
          ) : planFailed ? (
            // 시작도 못 했으면 걸린 시간(0:00)은 뜻이 없어 빼고 무엇이 안 됐는지만
            last.label
          ) : (
            `${last.label} · ${elapsedLabel(now - startedAt)}`
          )}
        </span>
      </div>
      {!running && planFailed && onRetry && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft px-4 py-3">
          {/* 서버가 알려 준 까닭이 있으면 (예: 남은 횟수) 그대로 한 줄 */}
          {failMsg && <p className="min-w-0 break-keep text-sm text-body">{failMsg}</p>}
          <button
            type="button"
            onClick={onRetry}
            className="press inline-flex h-11 items-center rounded-btn border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-subtle"
          >
            다시 시도
          </button>
        </div>
      )}
      {(running || paused) && (
        // 세 칸 (P-020 B): 글 쓰기 → 그림 그리기 → 가격·글자 검사. 동그라미 사이 선, 지금 칸은 굵게
        <ol
          className="grid grid-cols-3 border-t border-line-soft px-2 pb-3 pt-4"
          aria-label="만드는 단계"
        >
          {stages.map((x, i) => (
            <li key={x.id} className="relative flex flex-col items-center gap-2 px-1 text-center">
              {i < stages.length - 1 && (
                <span
                  className={`absolute left-1/2 top-[9px] h-px w-full ${x.state === "done" ? "bg-ink" : "bg-line"}`}
                  aria-hidden
                />
              )}
              <span className="relative flex rounded-full bg-white">
                <Mark state={x.state} accent />
              </span>
              <span
                className={`break-keep text-sm leading-snug ${x.state === "wait" ? "text-muted" : TEXT[x.state]}`}
              >
                {x.label}
              </span>
            </li>
          ))}
        </ol>
      )}
      {(running || paused) && (
        <div className="border-t border-line-soft">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="press flex h-11 w-full items-center justify-between px-4 text-sm font-semibold text-body hover:text-ink"
          >
            자세히
            <svg
              width="16"
              height="16"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`text-muted transition-transform duration-200 ease-out motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
              aria-hidden
            >
              <path d="M5 8l5 5 5-5" />
            </svg>
          </button>
        </div>
      )}
      {(running || paused) && open && (
        <ol className="space-y-0 px-4 pb-3">
          {steps.map((s, i) => (
            <li key={s.id} className="relative pb-3 last:pb-0">
              {i < steps.length - 1 && (
                <span
                  className="absolute left-[9px] top-6 h-[calc(100%-18px)] w-px bg-line"
                  aria-hidden
                />
              )}
              <div className="flex items-center gap-3">
                <Mark state={s.state} />
                <span className={`text-sm ${TEXT[s.state]}`}>{s.label}</span>
              </div>
              {s.sub && (
                <ul className="mt-2 grid gap-1.5 pl-8 sm:grid-cols-2">
                  {s.sub.map((x) => (
                    <li key={x.id} className="flex items-center gap-2">
                      <Mark state={x.state} />
                      <span className={`text-sm ${TEXT[x.state]}`}>{x.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
