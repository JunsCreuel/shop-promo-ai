"use client";

import { useState } from "react";
import type { ClarifyQuestion } from "./aiClient";

/**
 * 만들기 전 비서 질문 (빠진 것만 0~4개). 선택지를 누르거나 직접 적고 "이대로 만들기".
 * "알아서"를 고르거나 비워 두면 그 질문은 AI 가 정한다.
 */

const AUTO = "알아서";

export type Answer = { id: string; question: string; value: string };

export function Questions({ questions, onDone, onSkip }: { questions: ClarifyQuestion[]; onDone: (answers: Answer[]) => void; onSkip: () => void }) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});

  function toggle(q: ClarifyQuestion, v: string) {
    setPicked((p) => {
      const cur = p[q.id] ?? [];
      if (v === AUTO) return { ...p, [q.id]: cur.includes(AUTO) ? [] : [AUTO] };
      const base = cur.filter((x) => x !== AUTO);
      const next = q.multi ? (base.includes(v) ? base.filter((x) => x !== v) : [...base, v]) : base.includes(v) ? [] : [v];
      return { ...p, [q.id]: next };
    });
  }

  function done() {
    const answers = questions.flatMap((q) => {
      const vals = (picked[q.id] ?? []).filter((v) => v !== AUTO);
      const t = (typed[q.id] ?? "").trim();
      const value = [...vals, ...(t ? [t] : [])].join(", ");
      return value ? [{ id: q.id, question: q.question, value }] : [];
    });
    onDone(answers);
  }

  return (
    <div className="space-y-5 rounded-card border border-line bg-white p-5 shadow-sm md:p-6">
      <h3 className="text-base font-bold">추가 질문</h3>
      {questions.map((q, i) => (
        <div key={q.id} className="space-y-2">
          <p className="text-sm font-medium text-ink">
            {i + 1}. {q.question}
          </p>
          <div className="flex flex-wrap gap-2" role={q.multi ? "group" : "radiogroup"} aria-label={q.question}>
            {[...q.options, AUTO].map((v) => {
              const on = (picked[q.id] ?? []).includes(v);
              return (
                <button
                  key={v}
                  type="button"
                  role={q.multi ? undefined : "radio"}
                  aria-checked={q.multi ? undefined : on}
                  aria-pressed={q.multi ? on : undefined}
                  onClick={() => toggle(q, v)}
                  className={`press h-10 rounded-full border px-4 text-sm transition-colors ${on ? "border-brand-700 bg-brand-50 font-medium text-brand-800" : "border-line bg-white text-body hover:bg-subtle"}`}
                >
                  {v}
                </button>
              );
            })}
          </div>
          <input
            value={typed[q.id] ?? ""}
            onChange={(e) => setTyped((t) => ({ ...t, [q.id]: e.target.value }))}
            maxLength={80}
            placeholder="직접 입력"
            aria-label={`${q.question} 직접 입력`}
            className="h-11 w-full rounded-btn border border-line bg-white px-3 text-base outline-none focus:border-ink"
          />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="button" onClick={done} className="press inline-flex h-11 items-center rounded-full bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
          이대로 만들기
        </button>
        <button type="button" onClick={onSkip} className="press inline-flex h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-subtle">
          건너뛰고 만들기
        </button>
      </div>
    </div>
  );
}

/** 답을 사장님 글 뒤에 붙인다 (AI 담당자·규칙 읽기가 함께 읽음) */
export function withAnswers(text: string, answers: Answer[]): string {
  if (!answers.length) return text;
  return `${text.trim()}\n\n[추가로 정한 것]\n${answers.map((a) => `- ${a.question} ${a.value}`).join("\n")}`;
}

/** "무엇을 만들까요" 답 → 크기 id (카드뉴스는 cards) */
export function outputSize(answers: Answer[]): string | null {
  const v = answers.find((a) => a.id === "output")?.value ?? "";
  if (v.includes("카드뉴스")) return "cards";
  if (v.includes("현수막")) return "banner3000";
  if (v.includes("포스터")) return "a2";
  if (v.includes("X배너") || v.includes("x배너")) return "xbanner";
  return null;
}
