import { Badge } from "@/components/ui";
import type { QuotaRemaining } from "@/lib/ai/types";
import { cn } from "@/lib/utils/cn";

/**
 * "이번 달 남은 횟수 3 / 12" 표시. 한도가 아직 임시값이면 "임시 한도" 배지.
 * 숫자는 서버(모듈 A)가 센 값이다. 화면은 보여 주기만 하고, 막는 것은 서버가 한다.
 */
export function QuotaBadge({ quota, className }: { quota: QuotaRemaining | null; className?: string }) {
  if (!quota) {
    return <p className={cn("text-sm text-muted", className)}>남은 생성 횟수는 준비 중이에요.</p>;
  }
  const empty = quota.remaining <= 0;
  return (
    <p className={cn("flex flex-wrap items-center gap-1.5 text-sm", empty ? "text-amber-800" : "text-muted", className)} data-testid="quota-badge">
      <span>
        이번 달 남은 횟수 <strong className={empty ? "text-amber-900" : "text-ink"}>{quota.remaining}</strong> / {quota.limit}
      </span>
      {quota.placeholder && <Badge tone="warning">임시 한도</Badge>}
    </p>
  );
}
