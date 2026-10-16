import type { Metadata } from "next";
import Link from "next/link";
import { formatYearMonth, isRealYearMonth, monthOptions } from "@/lib/admin/dates";
import { canUseMonthly, requireAdminPageShop } from "@/lib/admin/guard";
import { loadMonthlyView } from "@/lib/admin/monthly";
import { shopRefNames } from "@/lib/admin/monthlyHelpers";
import { listVisitViews } from "@/lib/admin/visits";
import { getQuotaSummary } from "@/lib/quota/summary";
import { findQuotaItem } from "@/lib/types/api";
import { cn } from "@/lib/utils/cn";
import { formatKoreanDate, kstDate, kstYearMonth } from "@/lib/utils/time";
import { AdminShopHeader } from "@/components/admin/AdminShopHeader";
import { MonthlyWorkspace } from "@/components/admin/MonthlyWorkspace";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "월간 계획·리포트" };

/** 프리미엄 월간 콘텐츠 계획(P7)과 월말 리포트(P8). 매니저만, 프리미엄 가게만. */
export default async function AdminMonthlyPage({ params, searchParams }: PageProps<"/admin/shops/[id]/monthly">) {
  const { id } = await params;
  const { shop } = await requireAdminPageShop(id);
  const header = <AdminShopHeader shop={shop} description="방문 메모로 이번 달 계획을 세우고, 월말에 원장님께 보낼 리포트를 만들어요." />;

  if (!canUseMonthly(shop)) {
    return (
      <div>
        {header}
        <EmptyState icon="chart" title="프리미엄 가게에서만 쓸 수 있어요" description="월간 계획과 리포트는 매니저 방문이 포함된 프리미엄 요금제의 기능이에요." />
      </div>
    );
  }

  const current = kstYearMonth();
  const options = monthOptions(current);
  const raw = (await searchParams).ym;
  const requested = typeof raw === "string" ? raw : "";
  const yearMonth = isRealYearMonth(requested) && options.includes(requested) ? requested : current;

  const [monthly, visits, quota] = await Promise.all([loadMonthlyView(shop.id, yearMonth), listVisitViews(shop.id, 20), getQuotaSummary(shop)]);
  const visitChoices = visits.map((v) => ({
    id: v.id,
    label: `${formatKoreanDate(v.date)} 방문${v.notes ? ` · ${v.notes.slice(0, 24)}${v.notes.length > 24 ? "…" : ""}` : ""}`,
  }));
  // 남은 횟수는 이번 달 기준이라, 이번 달을 볼 때만 보여 준다
  const isCurrent = yearMonth === current;

  return (
    <div>
      {header}
      <nav aria-label="달 고르기" className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {options.map((ym) => (
          <Link
            key={ym}
            href={`/admin/shops/${shop.id}/monthly?ym=${ym}`}
            aria-current={ym === yearMonth ? "page" : undefined}
            className={cn(
              "flex h-11 shrink-0 items-center rounded-full border px-4 text-[15px] font-semibold whitespace-nowrap",
              ym === yearMonth ? "border-brand-700 bg-brand-700 text-white" : "border-line bg-surface text-ink hover:bg-subtle",
            )}
          >
            {/* 올해면 "10월", 아니면 "2027년 1월" (휴대폰에서 한 줄에 들어가게) */}
            {ym.slice(0, 4) === current.slice(0, 4) ? `${Number(ym.slice(5, 7))}월` : formatYearMonth(ym)}
            {ym === current && <span className="ml-1 text-xs font-normal opacity-80">이번 달</span>}
          </Link>
        ))}
      </nav>
      <MonthlyWorkspace
        key={yearMonth}
        shopId={shop.id}
        initialMonthly={monthly}
        visits={visitChoices}
        refs={shopRefNames(shop)}
        today={kstDate()}
        remainingPlan={isCurrent && quota ? findQuotaItem(quota, "P7", "manager") : null}
        remainingReport={isCurrent && quota ? findQuotaItem(quota, "P8", "manager") : null}
      />
    </div>
  );
}
