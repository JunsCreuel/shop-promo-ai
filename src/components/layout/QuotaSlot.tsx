import { Badge } from "@/components/ui/Badge";
import type { QuotaSummary } from "@/lib/types/api";

/**
 * 대시보드 위쪽 "남은 생성 횟수" 자리.
 * 숫자는 모듈 A 의 getQuotaSummary() 가 채운다. 아직이면 "준비 중".
 */
export function QuotaSlot({ summary }: { summary: QuotaSummary | null }) {
  if (!summary) {
    return <span className="text-xs text-muted">남은 생성 횟수 준비 중</span>;
  }
  const landing = summary.owner.find((i) => i.feature === "P1");
  const slot = summary.owner.find((i) => i.feature === "P2");
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted">
      <span>
        이번 달 남은 생성
        {landing && ` · 페이지 ${landing.remaining}`}
        {slot && ` · 칸 ${slot.remaining}`}
      </span>
      {summary.placeholder && <Badge tone="warning">임시 한도</Badge>}
    </span>
  );
}
