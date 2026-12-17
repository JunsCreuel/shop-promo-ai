import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { LeadsTable } from "@/components/admin/LeadsTable";
import { listLeads, type Lead } from "@/lib/leads/store";
import { loadUsage } from "@/lib/admin/usage";
import { summarizeConsult, type ConsultFunnel } from "@/lib/admin/funnelSteps";
import { LEAD_STATUSES } from "@/lib/leads/leads";

export const metadata: Metadata = { title: "상담 신청" };
export const dynamic = "force-dynamic";

const DAY_MS = 86_400_000;
const num = (n: number) => n.toLocaleString("ko-KR");

/** 최근 days 일 신청을 업종별로 센다 (많은 것부터, 업종을 적지 않은 신청은 "업종 없음") */
function byIndustry(rows: Lead[], days: number): [string, number][] {
  const sinceMs = Date.now() - days * DAY_MS;
  const count = new Map<string, number>();
  for (const r of rows) if (r.createdAt >= sinceMs) count.set(r.industry || "업종 없음", (count.get(r.industry || "업종 없음") ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]);
}

function FunnelRow({ label, f }: { label: string; f: ConsultFunnel }) {
  return (
    <tr className="border-t border-line-soft">
      <th scope="row" className="py-2 pr-4 text-left font-semibold">
        {label}
      </th>
      <td className="py-2 pr-4 text-right tabular-nums">{num(f.visits)}</td>
      <td className="py-2 pr-4 text-right tabular-nums">{num(f.clicks)}</td>
      <td className="py-2 pr-4 text-right tabular-nums">{num(f.leads)}</td>
      <td className="py-2 text-right font-bold tabular-nums">{f.rate === null ? "—" : `${f.rate}%`}</td>
    </tr>
  );
}

/**
 * 관리 서비스 상담 신청: 방문 → 상담 버튼 → 신청 숫자(7일 · 30일)와 업종별 신청 수, 그 아래 접수 목록(신규 · 연락함 · 계약 · 보류 · 지우기).
 * 방문 · 버튼 · 신청 횟수는 관리자 계정과 자동화 도구를 빼고 센 값이고, 업종별 수는 목록(최근 300건)에서 센다.
 * 상담을 마친 지 1년 지나면 자동으로 지움 (retention).
 */
export default async function LeadsPage() {
  await requireManager();
  const [rows, usage] = await Promise.all([listLeads().catch(() => null), loadUsage(30).catch(() => null)]);
  const week = usage ? summarizeConsult(usage.slice(-7).map((d) => d.funnel)) : null;
  const month = usage ? summarizeConsult(usage.map((d) => d.funnel)) : null;
  const counts = rows ? LEAD_STATUSES.map((s) => `${s.label} ${rows.filter((r) => r.status === s.id).length}`).join(" · ") : "";
  return (
    <div className="space-y-6">
      <PageHeader title="상담 신청" />
      <section className="grid gap-6 border-y border-line-soft py-5 lg:grid-cols-2">
        <div>
          <h2 className="text-base font-bold">방문 대비 신청</h2>
          {week && month ? (
            <table className="mt-2 w-full text-sm max-sm:[&_td]:pr-2 max-sm:[&_th]:pr-2">
              <thead>
                <tr className="text-muted">
                  <th scope="col" className="py-1 pr-4 text-left font-normal">
                    기간
                  </th>
                  <th scope="col" className="py-1 pr-4 text-right font-normal">
                    첫 화면 방문
                  </th>
                  <th scope="col" className="py-1 pr-4 text-right font-normal">
                    상담 버튼
                  </th>
                  <th scope="col" className="py-1 pr-4 text-right font-normal">
                    신청
                  </th>
                  <th scope="col" className="py-1 text-right font-normal">
                    신청 비율
                  </th>
                </tr>
              </thead>
              <tbody>
                <FunnelRow label="최근 7일" f={week} />
                <FunnelRow label="최근 30일" f={month} />
              </tbody>
            </table>
          ) : (
            <p className="mt-2 text-sm text-danger">숫자를 불러오지 못했어요.</p>
          )}
        </div>
        <div>
          <h2 className="text-base font-bold">업종별 신청</h2>
          {rows ? (
            <dl className="mt-2 space-y-1 text-sm">
              {[
                ["최근 7일", byIndustry(rows, 7)] as const,
                ["최근 30일", byIndustry(rows, 30)] as const,
              ].map(([label, list]) => (
                <div key={label} className="flex gap-3 border-t border-line-soft py-2">
                  <dt className="w-20 shrink-0 font-semibold">{label}</dt>
                  <dd className="text-body">{list.length ? list.map(([k, n]) => `${k} ${n}`).join(" · ") : "없음"}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-2 text-sm text-danger">목록을 불러오지 못했어요.</p>
          )}
        </div>
      </section>
      {rows && <p className="text-sm text-muted">{counts}</p>}
      {rows ? <LeadsTable rows={rows} /> : <p className="text-sm text-danger">목록을 불러오지 못했어요.</p>}
    </div>
  );
}
