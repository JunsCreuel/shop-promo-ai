import { formatUsd } from "@/lib/admin/labels";
import type { AdminUsageSummary } from "@/lib/admin/types";
import type { QuotaItem, QuotaSummary } from "@/lib/types/api";
import { cn } from "@/lib/utils/cn";

/** 이번 달 생성 횟수(원장님 몫·매니저 제공량)와 AI 원가 */
export function QuotaUsage({ quota, usage }: { quota: QuotaSummary | null; usage: AdminUsageSummary | null }) {
  return (
    <div className="space-y-4">
      {usage ? (
        <dl className="grid grid-cols-3 gap-2 text-center">
          <Stat label="AI 원가" value={formatUsd(usage.costUsd)} />
          <Stat label="전체 호출" value={`${usage.totalCalls}회`} />
          <Stat label="검사 실패" value={`${usage.p9Failures}회`} warn={usage.p9Failures > 0} />
        </dl>
      ) : (
        <p className="text-sm text-muted">이번 달 사용 기록을 읽지 못했어요.</p>
      )}
      {quota ? (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-10">
          <QuotaList title="원장님 몫" items={quota.owner} />
          {quota.manager.length > 0 && <QuotaList title="매니저 제공량" items={quota.manager} />}
        </div>
      ) : (
        <p className="text-sm text-muted">남은 횟수를 읽지 못했어요.</p>
      )}
      {quota && (
        <p className="text-xs text-muted">
          오늘 다시 만들기·실패 {quota.dailyRetry.used} / {quota.dailyRetry.cap}회
          {quota.placeholder && " · 한도는 시험용 임시값이에요."}
        </p>
      )}
    </div>
  );
}

function Stat({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-subtle px-2 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cn("mt-1 text-[17px] font-bold", warn ? "text-red-700" : "text-ink")}>{value}</dd>
    </div>
  );
}

function QuotaList({ title, items }: { title: string; items: QuotaItem[] }) {
  const enabled = items.filter((i) => i.enabled);
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {enabled.length === 0 ? (
        <p className="mt-1 text-sm text-muted">쓸 수 있는 기능이 없어요.</p>
      ) : (
        <ul className="mt-1.5 space-y-1 text-sm">
          {enabled.map((item) => (
            <li key={item.feature} className="flex justify-between gap-2">
              <span className="text-muted">{item.label}</span>
              <span className={cn("font-semibold whitespace-nowrap", item.remaining === 0 && "text-red-700")}>
                {item.used} / {item.limit}회
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
