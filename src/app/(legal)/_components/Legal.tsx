import type { ReactNode } from "react";

/** 약관 화면 부품: 제목·조항·표 (2026-12-03 전면 개정: 초안 표시 · 노란 확인 표시를 빼고 공고일 · 시행일) */

/** "2026-12-10" → "2026년 12월 10일" */
export function koDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

export function LegalTitle({
  title,
  effective,
  announced,
}: {
  title: string;
  effective: string;
  announced?: string;
}) {
  return (
    <div className="mb-6">
      <h1 className="text-[24px] font-bold text-ink">{title}</h1>
      <p className="mt-1 text-sm text-muted">
        {announced ? `공고일 ${koDate(announced)} · ` : ""}시행일 {koDate(effective)}
      </p>
    </div>
  );
}

export function Section({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mb-7 scroll-mt-20">
      <h2 className="mb-2 text-[17px] font-bold text-ink">{title}</h2>
      <div className="space-y-2 text-[15px] leading-relaxed text-ink">{children}</div>
    </section>
  );
}

/** 회사 정보 칸 (config/site.ts COMPANY). 아직 비어 있으면 회색으로 "사업자 등록 후 게시" */
export function Info({
  value,
  fallback = "사업자 등록 후 게시",
}: {
  value: string;
  fallback?: string;
}) {
  return value ? <>{value}</> : <span className="text-muted">{fallback}</span>;
}

export function List({ items, ordered = false }: { items: ReactNode[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`${ordered ? "list-decimal" : "list-disc"} space-y-1 pl-5`}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </Tag>
  );
}

export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="bg-subtle text-muted">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t border-line align-top">
              {row.map((cell, j) => (
                <td key={j} className="px-3 py-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 목차 (조항 id 로 이동) */
export function Toc({ items }: { items: { id: string; title: string }[] }) {
  return (
    <nav aria-label="목차" className="mb-8 rounded-xl border border-line bg-surface px-4 py-3">
      <p className="mb-2 text-sm font-semibold text-muted">목차</p>
      <ol className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {items.map((t) => (
          <li key={t.id}>
            <a href={`#${t.id}`} className="text-ink underline-offset-2 hover:underline">
              {t.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
