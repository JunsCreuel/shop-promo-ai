"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui";
import type { ShowcaseItem } from "@/lib/showcase/store";

/**
 * 첫 화면 예시 띠 관리 (2026-11-17). 올린 세트 카드를 첫 화면에 보이기·숨기기·지우기.
 * 첫 화면은 1분 캐시라 바꾼 뒤 1분 안에 반영된다. 올리기는 행사 세트 결과 화면(/create/event)에서.
 */

const when = (iso: string) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function ShowcaseAdmin() {
  const [items, setItems] = useState<ShowcaseItem[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(
    () =>
      fetch("/api/admin/showcase")
        .then((r) => r.json())
        .then((j: { ok?: boolean; items?: ShowcaseItem[]; message?: string }) => {
          if (!j.ok) return setMsg(j.message ?? "목록을 불러오지 못했어요.");
          setItems(j.items ?? []);
        })
        .catch(() => setMsg("목록을 불러오지 못했어요.")),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  async function act(id: string, method: "PATCH" | "DELETE", visible?: boolean) {
    if (method === "DELETE" && !window.confirm("이 예시를 지울까요? 그림도 함께 지워져요.")) return;
    setBusy(id);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/showcase/${id}`, { method, headers: { "Content-Type": "application/json" }, body: method === "PATCH" ? JSON.stringify({ visible }) : undefined });
      if (!res.ok) setMsg("바꾸지 못했어요.");
      await load();
    } finally {
      setBusy(null);
    }
  }

  if (!items) return msg ? <p role="alert" className="text-sm text-red-600">{msg}</p> : <p className="text-sm text-muted">불러오는 중…</p>;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        첫 화면에 보이는 것 {items.filter((x) => x.visible).length}개 · 전체 {items.length}개
      </p>
      {msg && (
        <p role="alert" className="text-sm text-red-600">
          {msg}
        </p>
      )}
      {items.length === 0 ? (
        <p className="text-sm text-muted">올린 예시가 없어요.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {items.map((x) => (
            <li key={x.id} className={`overflow-hidden rounded-card border border-line-soft bg-white ${x.visible ? "" : "opacity-50"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Storage 공개 그림 */}
              <img src={x.imageUrl} alt="" width={720} height={900} loading="lazy" className="aspect-[4/5] w-full object-cover" />
              <div className="space-y-2 p-4 text-sm">
                <p className="font-medium text-ink">{x.storeName}</p>
                <p className="line-clamp-2 text-body">{x.caption}</p>
                {x.productName && <p className="truncate text-muted">{x.productName}</p>}
                <p className="text-xs text-muted">{when(x.createdAt)} · {x.visible ? "보이는 중" : "숨김"}</p>
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="secondary" disabled={busy === x.id} onClick={() => void act(x.id, "PATCH", !x.visible)}>
                    {x.visible ? "숨기기" : "보이기"}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy === x.id} onClick={() => void act(x.id, "DELETE")}>
                    지우기
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
