import { Badge } from "@/components/ui/Badge";
import type { QuotaState } from "./useQuota";

/** "이번 달 남은 횟수: 전체 만들기 2/3 · 칸 다시 만들기 28/30" */
export function QuotaLine({ quota, features }: { quota: QuotaState; features: Array<{ id: string; label: string }> }) {
  if (quota.status === "loading") return <p className="mt-2 text-sm text-muted">남은 횟수를 불러오는 중…</p>;
  if (quota.status === "unavailable") return <p className="mt-2 text-sm text-muted">남은 횟수 보기는 준비 중이에요.</p>;
  const parts = features.flatMap((f) => {
    const item = quota.items[f.id];
    return item ? [`${f.label} ${item.remaining}/${item.limit}`] : [];
  });
  if (parts.length === 0) return null;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted" data-testid="quota-line">
      <span>이번 달 남은 횟수: {parts.join(" · ")}</span>
      {quota.placeholder && <Badge tone="warning">임시 한도</Badge>}
    </p>
  );
}
