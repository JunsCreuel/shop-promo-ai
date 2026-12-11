"use client";

import { useState } from "react";
import { LOOK_INFO } from "@/components/auto-banner/fullEngine";
import { tasteRows, type TasteRow } from "@/lib/taste/tasteLooks";
import type { ShopTaste } from "@/lib/taste/tastes";

/** 취향 하나 지우기 → 남은 취향 (못 지웠으면 null) */
export async function forgetTaste(id: TasteRow["id"]): Promise<ShopTaste | null> {
  const res = await fetch("/api/tastes", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id }),
  }).catch(() => null);
  if (!res?.ok) return null;
  return ((await res.json().catch(() => null)) as { taste?: ShopTaste } | null)?.taste ?? null;
}

/** 기억한 디자인 취향 (마이페이지 · 만들 내용 카드가 같이 씀, 2026-12-04 대표 "사장님이 직접 보고 지울 수도") */
export function TasteList({
  taste,
  onTaste,
}: {
  taste: ShopTaste;
  onTaste: (t: ShopTaste) => void;
}) {
  const [busy, setBusy] = useState<TasteRow["id"] | null>(null);
  const [failed, setFailed] = useState(false);
  async function drop(id: TasteRow["id"]) {
    setBusy(id);
    setFailed(false);
    const left = await forgetTaste(id);
    setBusy(null);
    if (left) onTaste(left);
    else setFailed(true);
  }
  return (
    <>
      <ul className="divide-y divide-line-soft" aria-label="디자인 취향">
        {tasteRows(taste, (l) => LOOK_INFO[l].name).map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-4 text-sm">
            <span className="min-w-0 break-keep py-3 font-semibold text-ink">{r.label}</span>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void drop(r.id)}
              aria-label={`${r.label} 지우기`}
              className="press -mr-2 inline-flex h-11 shrink-0 items-center rounded-btn px-2 text-sm font-semibold text-body hover:bg-subtle hover:text-ink disabled:opacity-40"
            >
              지우기
            </button>
          </li>
        ))}
      </ul>
      {failed && (
        <p className="pb-3 text-sm text-danger" role="alert">
          지우지 못했어요. 다시 눌러 주세요.
        </p>
      )}
    </>
  );
}

/** 마이페이지 칸 (기억한 것이 없으면 칸째 없음) */
export function TasteSection({ initial }: { initial: ShopTaste }) {
  const [taste, setTaste] = useState(initial);
  if (!taste.picks.length && !taste.look) return null;
  return (
    <section className="rounded-card border border-line-soft px-5 py-4">
      <h2 className="pb-2 text-lg font-bold text-ink">디자인 취향</h2>
      <TasteList taste={taste} onTaste={setTaste} />
    </section>
  );
}
