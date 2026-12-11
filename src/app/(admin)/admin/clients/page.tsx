import type { Metadata } from "next";
import Link from "next/link";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { ButtonLink } from "@/components/ui";
import { getWork, listClients } from "@/lib/clients/store";
import { waitsForStaff } from "@/lib/clients/clients";
import { monthKey } from "@/lib/clients/plan";
import { cleanWork, hoursText, workSummary, type WorkSummary } from "@/lib/clients/workLog";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";

export const metadata: Metadata = { title: "가게 관리" };
export const dynamic = "force-dynamic";

const industryLabel = (id: string) => INDUSTRY_TILES.find((t) => t.id === id)?.label ?? "";

/** 관리 서비스 가게 목록 */
export default async function ClientsPage() {
  await requireManager();
  const rows = await listClients().catch(() => null);
  const month = monthKey(new Date());
  const sums = new Map<string, WorkSummary>(
    await Promise.all(
      (rows ?? []).map(
        async (c) =>
          [
            c.id,
            workSummary(await getWork(c.id, month).catch(() => cleanWork(month, null))),
          ] as const,
      ),
    ),
  );
  const staff = [...sums.values()].reduce((s, w) => s + w.staff, 0);
  const promo = [...sums.values()].reduce((s, w) => s + w.promo, 0);
  const ratio = staff + promo ? Math.round((promo / (staff + promo)) * 100) : 0;
  return (
    <div className="space-y-6">
      <PageHeader title="가게 관리" />
      <ButtonLink href="/admin/clients/new">가게 추가</ButtonLink>
      {staff + promo > 0 && (
        <p className="text-base">
          이번 달 전체: 담당자 {hoursText(staff)} · PROMO {hoursText(promo)} ·{" "}
          <span className="font-bold text-brand-700">PROMO 비율 {ratio}%</span>
        </p>
      )}
      {!rows ? (
        <p className="text-sm text-danger">목록을 불러오지 못했어요.</p>
      ) : !rows.length ? (
        <p className="text-base text-muted">아직 등록한 가게가 없어요.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((c) => (
            <li key={c.id}>
              <Link
                href={`/admin/clients/${c.id}`}
                className="block rounded-card border border-line-soft p-4 hover:border-ink"
              >
                <p className="text-lg font-bold">
                  {c.name}
                  {c.source === "app" && (
                    <span className="ml-2 align-middle text-sm font-semibold text-brand-700">
                      앱 가입
                    </span>
                  )}
                  {c.source === "web" && (
                    <span className="ml-2 align-middle text-sm font-semibold text-brand-700">
                      사이트 등록
                    </span>
                  )}
                  {waitsForStaff(c) && (
                    <span className="ml-2 inline-flex h-6 items-center rounded-full bg-brand-700 px-2 align-middle text-xs font-bold text-white">
                      새 말
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {[industryLabel(c.industry), c.area].filter(Boolean).join(" · ")}
                </p>
                {(sums.get(c.id)?.staff ?? 0) + (sums.get(c.id)?.promo ?? 0) > 0 && (
                  <p className="mt-1 text-sm font-semibold text-brand-700">
                    이번 달 PROMO 비율 {sums.get(c.id)?.ratio}%
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
