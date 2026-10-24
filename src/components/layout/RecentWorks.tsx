"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SIZE_SHORT } from "@/components/auto-banner/options";

type Summary = { id: string; title: string; sizeId: string; mode: string; thumb: string | null; updatedAt: string };

export const designHref = (d: { id: string; mode: string }) =>
  d.mode === "editor" ? `/banner?d=${d.id}` : d.mode === "cards" ? `/create/cards?d=${d.id}` : d.mode === "blog" ? `/create/blog?d=${d.id}` : `/create?d=${d.id}`;

/**
 * 작업 칸 아래 "최근 작업" (수노 작업 목록처럼). 저장될 때마다(refresh 가 바뀔 때) 다시 불러온다.
 * kind 를 주면 그 종류만 (cards = 카드뉴스, blog = 블로그 글, banner = 나머지).
 */
export function RecentWorks({ refresh, current, kind }: { refresh?: string | null; current?: string | null; kind?: "cards" | "blog" | "banner" }) {
  const [list, setList] = useState<Summary[] | null>(null);

  useEffect(() => {
    let alive = true;
    void fetch("/api/designs")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { designs?: Summary[] } | null) => {
        if (alive) setList(d?.designs ?? []);
      })
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [refresh]);

  const shown = (list ?? []).filter((d) => !kind || (kind === "banner" ? d.mode !== "cards" && d.mode !== "blog" : d.mode === kind)).slice(0, 12);
  if (list && !shown.length) return null;

  return (
    <section aria-label="최근 작업">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-bold">최근 작업</h2>
        <Link href="/designs" className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
          전체 보기
        </Link>
      </div>
      {!list ? (
        <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-line-soft" />
          ))}
        </ul>
      ) : (
        <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6">
          {shown.map((d) => (
            <li key={d.id}>
              <Link
                href={designHref(d)}
                aria-current={d.id === current ? "true" : undefined}
                className={`press block overflow-hidden rounded-xl border bg-white transition-colors ${d.id === current ? "border-brand-500 ring-2 ring-brand-100" : "border-line-soft hover:border-line"}`}
              >
                <span className="flex aspect-[3/4] items-center justify-center overflow-hidden bg-subtle">
                  {d.thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.thumb} alt="" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-faint">{SIZE_SHORT[d.sizeId] ?? d.sizeId}</span>
                  )}
                </span>
                <span className="block truncate px-2 py-1.5 text-xs text-body">{d.title || "디자인"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
