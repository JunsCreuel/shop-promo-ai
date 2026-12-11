"use client";

import { useState } from "react";
import type { Lead } from "@/lib/leads/store";

const day = (ms: number) =>
  new Date(ms).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
  });

/** 아직 상담하지 않은 본사 건을 맨 위로 (나머지 차례는 그대로) */
const brandFirst = (xs: Lead[]) =>
  [...xs].sort(
    (a, b) => Number(b.kind === "brand" && !b.doneAt) - Number(a.kind === "brand" && !a.doneAt),
  );

/** 상담 신청 목록. 상담 완료 · 지우기 (지우기는 확인 뒤). 갈래 = 가게 하나 / 본사 */
export function LeadsTable({ rows: initial }: { rows: Lead[] }) {
  const [rows, setRows] = useState(() => brandFirst(initial));
  const [busy, setBusy] = useState<string | null>(null);

  async function call(method: "PATCH" | "DELETE", body: object): Promise<boolean> {
    const res = await fetch("/api/leads", {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    return Boolean(res?.ok);
  }
  async function done(r: Lead) {
    setBusy(r.id);
    const next = r.doneAt === null;
    if (await call("PATCH", { id: r.id, done: next }))
      setRows((xs) =>
        xs.map((x) => (x.id === r.id ? { ...x, doneAt: next ? Date.now() : null } : x)),
      );
    setBusy(null);
  }
  async function remove(r: Lead) {
    if (!window.confirm(`${r.shop} 신청을 지울까요? 되돌릴 수 없어요.`)) return;
    setBusy(r.id);
    if (await call("DELETE", { id: r.id })) setRows((xs) => xs.filter((x) => x.id !== r.id));
    setBusy(null);
  }

  if (!rows.length) return <p className="text-base text-muted">아직 신청이 없어요.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li
          key={r.id}
          className={`rounded-card border border-line-soft p-4 ${r.doneAt ? "opacity-60" : ""}`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-lg font-bold">
              {r.kind === "brand" && (
                <span className="mr-2 rounded-btn border border-line px-2 py-0.5 align-middle text-xs font-semibold text-body">
                  본사
                </span>
              )}
              {r.shop}{" "}
              <span className="text-sm font-normal text-muted">
                {[r.industry, r.area].filter(Boolean).join(" · ")}
              </span>
            </p>
            <span className="text-sm text-muted">{day(r.createdAt)}</span>
          </div>
          <p className="mt-1 text-base">
            {r.name && `${r.name} · `}
            <a href={`tel:${r.phone.replace(/[^\d]/g, "")}`} className="underline">
              {r.phone}
            </a>
          </p>
          {r.note && <p className="mt-2 whitespace-pre-line text-sm text-body">{r.note}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={busy === r.id}
              onClick={() => done(r)}
              className="press h-10 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink"
            >
              {r.doneAt ? "상담 완료 취소" : "상담 완료"}
            </button>
            <button
              type="button"
              disabled={busy === r.id}
              onClick={() => remove(r)}
              className="press h-10 rounded-btn border border-line px-4 text-sm font-semibold text-danger hover:border-danger"
            >
              지우기
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
