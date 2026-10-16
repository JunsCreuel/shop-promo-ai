import type { ReactNode } from "react";

/** 약관 화면 부품: 제목·조항·확인 필요 표시 */

export function LegalTitle({ title, version }: { title: string; version: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-[24px] font-bold text-ink">{title}</h1>
      <p className="mt-1 text-sm text-muted">시행일: {version} (초안)</p>
      <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
        이 문서는 출시 전 초안이에요. <Todo>노란 표시</Todo>가 있는 곳은 사업자 정보와 운영 정책이 정해진 뒤 채우고, 법률 검토를
        받아야 해요.
      </p>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-7">
      <h2 className="mb-2 text-[17px] font-bold text-ink">{title}</h2>
      <div className="space-y-2 text-[15px] leading-relaxed text-ink">{children}</div>
    </section>
  );
}

/** 아직 정하지 않은 내용 (사업자 정보 등) */
export function Todo({ children = "(사업자 정보 확인 필요)" }: { children?: ReactNode }) {
  return <mark className="rounded bg-amber-100 px-1 text-amber-900">{children}</mark>;
}

export function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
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
