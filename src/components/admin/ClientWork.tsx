"use client";

import { useState, type FormEvent } from "react";
import { Button, Input } from "@/components/ui";
import {
  hoursText,
  MANUAL_MAX_MINUTES,
  MANUAL_WHAT_MAX,
  workSummary,
  type WorkMonth,
} from "@/lib/clients/workLog";

/** 관리 가게: 이번 달 일한 시간 — 담당자(사람) · PROMO 가 대신한 시간과 비율, 앱 밖에서 한 일 더하기 */
export function ClientWork({ id, initial }: { id: string; initial: WorkMonth }) {
  const [work, setWork] = useState(initial);
  const [what, setWhat] = useState("");
  const [minutes, setMinutes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sum = workSummary(work);

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/clients/work", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, what, minutes: Number(minutes) }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as {
      work?: WorkMonth;
      message?: string;
    } | null;
    if (data?.work) {
      setWork(data.work);
      setWhat("");
      setMinutes("");
    } else setError(data?.message ?? "다시 시도해 주세요.");
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-card border border-line-soft px-4 py-3">
          <p className="text-sm text-muted">담당자</p>
          <p className="text-xl font-bold">{hoursText(sum.staff)}</p>
        </div>
        <div className="rounded-card border border-line-soft px-4 py-3">
          <p className="text-sm text-muted">PROMO</p>
          <p className="text-xl font-bold">{hoursText(sum.promo)}</p>
        </div>
        <div className="rounded-card border border-line-soft px-4 py-3">
          <p className="text-sm text-muted">PROMO 비율</p>
          <p className="text-xl font-bold text-brand-700">{sum.ratio}%</p>
        </div>
      </div>
      {sum.lines.length ? (
        <ul className="divide-y divide-line-soft rounded-card border border-line-soft">
          {sum.lines.map((l, i) => (
            <li key={`${l.label}-${i}`} className="flex items-baseline gap-3 px-4 py-2 text-sm">
              <span
                className={`w-14 shrink-0 font-semibold ${l.who === "promo" ? "text-brand-700" : "text-muted"}`}
              >
                {l.who === "promo" ? "PROMO" : "담당자"}
              </span>
              <span className="flex-1">
                {l.label}
                {l.count > 1 ? ` × ${l.count}` : ""}
              </span>
              <span className="text-muted">{hoursText(l.minutes)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base text-muted">이번 달 기록이 아직 없어요.</p>
      )}
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <label className="min-w-48 flex-1 space-y-1">
          <span className="text-sm font-semibold">앱 밖에서 한 일</span>
          <Input
            value={what}
            onChange={(e) => setWhat(e.target.value)}
            maxLength={MANUAL_WHAT_MAX}
            placeholder="전화 상담 · 매장 방문 · 인스타 올리기"
          />
        </label>
        <label className="w-24 space-y-1">
          <span className="text-sm font-semibold">분</span>
          <Input
            value={minutes}
            onChange={(e) => setMinutes(e.target.value.replace(/[^0-9]/g, ""))}
            inputMode="numeric"
            maxLength={3}
          />
        </label>
        <Button
          type="submit"
          disabled={
            busy || !what.trim() || !Number(minutes) || Number(minutes) > MANUAL_MAX_MINUTES
          }
        >
          더하기
        </Button>
      </form>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
