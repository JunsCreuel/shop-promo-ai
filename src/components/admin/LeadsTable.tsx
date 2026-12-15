"use client";

import { useState } from "react";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/leads/leads";
import type { Lead } from "@/lib/leads/store";

const day = (ms: number) => new Date(ms).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" });

/** 신규를 맨 위로, 그 안에서는 본사 건 먼저 (나머지 차례는 그대로 = 최근 것부터) */
const newFirst = (xs: Lead[]) => [...xs].sort((a, b) => Number(b.status === "new") - Number(a.status === "new") || Number(b.kind === "brand" && b.status === "new") - Number(a.kind === "brand" && a.status === "new"));

/** 상담 신청 목록. 접수 상태(신규 · 연락함 · 계약 · 보류) 바꾸기 · 지우기 (지우기는 확인 뒤). 갈래 = 가게 하나 / 본사 */
export function LeadsTable({ rows: initial }: { rows: Lead[] }) {
  const [rows, setRows] = useState(() => newFirst(initial));
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  async function call(method: "PATCH" | "DELETE", body: object): Promise<{ doneAt?: number | null } | null> {
    const res = await fetch("/api/leads", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (!res?.ok) return null;
    return ((await res.json().catch(() => null)) as { doneAt?: number | null } | null) ?? {};
  }
  async function move(r: Lead, status: LeadStatus) {
    if (r.status === status) return;
    setBusy(r.id);
    setFailed(null);
    const out = await call("PATCH", { id: r.id, status });
    if (out) setRows((xs) => xs.map((x) => (x.id === r.id ? { ...x, status, doneAt: out.doneAt ?? null } : x)));
    else setFailed(r.id);
    setBusy(null);
  }
  async function remove(r: Lead) {
    if (!window.confirm(`${r.shop} 신청을 지울까요? 되돌릴 수 없어요.`)) return;
    setBusy(r.id);
    setFailed(null);
    if (await call("DELETE", { id: r.id })) setRows((xs) => xs.filter((x) => x.id !== r.id));
    else setFailed(r.id);
    setBusy(null);
  }

  if (!rows.length) return <p className="text-base text-muted">아직 신청이 없어요.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id} className={`rounded-card border p-4 ${r.status === "new" ? "border-ink" : "border-line-soft"}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-lg font-bold">
              {r.kind === "brand" && <span className="mr-2 rounded-btn border border-line px-2 py-0.5 align-middle text-xs font-semibold text-body">본사</span>}
              {r.shop} <span className="text-sm font-normal text-muted">{[r.industry, r.area].filter(Boolean).join(" · ")}</span>
            </p>
            <span className="text-sm text-muted">{day(r.createdAt)}</span>
          </div>
          <p className="mt-1 text-base">
            {r.name && `${r.name} · `}
            <a href={`tel:${r.phone.replace(/[^\d]/g, "")}`} className="underline">
              {r.phone}
            </a>
          </p>
          {r.channels.length > 0 && <p className="mt-1 text-sm text-body">원하는 채널: {r.channels.join(", ")}</p>}
          {r.note && <p className="mt-2 whitespace-pre-line text-sm text-body">{r.note}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div role="group" aria-label="접수 상태" className="flex flex-wrap gap-1">
              {LEAD_STATUSES.map((s) => (
                <button key={s.id} type="button" disabled={busy === r.id} aria-pressed={r.status === s.id} onClick={() => move(r, s.id)} className={`press h-10 rounded-btn border px-3 text-sm font-semibold ${r.status === s.id ? "border-ink bg-ink text-white" : "border-line bg-white text-body hover:border-ink"}`}>
                  {s.label}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy === r.id} onClick={() => remove(r)} className="press ml-auto h-10 rounded-btn border border-line px-4 text-sm font-semibold text-danger hover:border-danger">
              지우기
            </button>
          </div>
          {failed === r.id && (
            <p className="mt-2 text-sm font-semibold text-danger" role="alert">
              바꾸지 못했어요. 다시 눌러 주세요.
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
