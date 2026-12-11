"use client";

import { useState } from "react";
import type { CopySummary } from "@/lib/designs/copyLinks";
import { formatDateTime } from "@/lib/locale/format";

type Run = { by: string; at: string; linked: number; toLink: number };

const ROWS: { key: keyof CopySummary; label: string }[] = [
  { key: "fullDesigns", label: "새 홍보물" },
  { key: "fullWithEdits", label: "수정 사본이 있는 홍보물" },
  { key: "toLink", label: "이어 붙일 사본" },
  { key: "alreadyLinked", label: "이미 이어 붙은 사본" },
  { key: "missingCopies", label: "지워진 사본" },
  { key: "otherOwner", label: "다른 계정 사본" },
  { key: "unknownParent", label: "원본을 모르는 사본" },
];

/** 지금 시각 (기록 줄용) */
const nowIso = () => new Date().toISOString();

/** 수정 사본 정리 (관리자): 미리 보기 숫자 → [사본 N개 이어 붙이기] → 확인 한 번 → 결과 숫자. 이어 붙일 것이 없으면 잠금 */
export function DesignCopiesPanel({
  initial,
  runs: initialRuns,
}: {
  initial: CopySummary;
  runs: Run[];
}) {
  const [sum, setSum] = useState(initial);
  const [runs, setRuns] = useState(initialRuns);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    const before = sum.toLink;
    try {
      const res = await fetch("/api/admin/design-copies", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: "link" }),
      });
      const data = (await res.json().catch(() => null)) as
        (Partial<CopySummary> & { ok?: boolean; linked?: number; message?: string }) | null;
      if (!res.ok || !data?.ok) return setMsg(data?.message ?? "정리하지 못했어요.");
      setSum((s) => {
        const next = { ...s };
        for (const r of ROWS)
          if (typeof data[r.key] === "number") next[r.key] = data[r.key] as number;
        return next;
      });
      setRuns((rs) => [
        { by: "나", at: nowIso(), linked: data.linked ?? 0, toLink: before },
        ...rs,
      ]);
      setMsg(`이어 붙임 ${data.linked ?? 0}개`);
    } catch {
      setMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <div className="max-w-md space-y-5">
      <dl className="divide-y divide-line-soft rounded-card border border-line bg-white">
        {ROWS.map((r) => (
          <div key={r.key} className="flex items-center justify-between px-4 py-3 text-sm">
            <dt className="text-body">{r.label}</dt>
            <dd className="font-semibold tabular-nums text-ink">{sum[r.key]}</dd>
          </div>
        ))}
      </dl>
      {confirm ? (
        <div
          className="space-y-2 rounded-card border border-ink p-4"
          role="group"
          aria-label="이어 붙이기 확인"
        >
          <p className="text-sm font-semibold text-ink">{`사본 ${sum.toLink}개를 원본에 이어 붙일까요?`}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void run()}
              disabled={busy}
              className="press h-11 flex-1 rounded-btn bg-ink text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? "정리 중…" : "이어 붙이기"}
            </button>
            <button
              type="button"
              onClick={() => setConfirm(false)}
              disabled={busy}
              className="press h-11 flex-1 rounded-btn border border-line text-sm font-semibold text-ink hover:bg-subtle"
            >
              취소
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirm(true)}
          disabled={sum.toLink === 0}
          className="press h-12 w-full rounded-btn bg-brand-700 text-base font-semibold text-white hover:bg-brand-800 disabled:bg-line disabled:text-muted"
        >
          {`사본 ${sum.toLink}개 이어 붙이기`}
        </button>
      )}
      {msg && (
        <p className="text-sm text-ink" role="status">
          {msg}
        </p>
      )}
      {runs.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-ink">기록</h2>
          <ul className="divide-y divide-line-soft rounded-card border border-line bg-white text-sm">
            {runs.map((r, i) => (
              <li
                key={`${r.at}-${i}`}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="min-w-0 truncate text-body">{`${formatDateTime(r.at)} · ${r.by}`}</span>
                <span className="shrink-0 tabular-nums text-ink">{`${r.linked}개`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
