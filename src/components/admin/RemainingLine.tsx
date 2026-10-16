import type { QuotaRemaining } from "@/lib/ai/types";

/** "이번 달 남은 횟수 1 / 2회 (임시 한도)" — 매니저 제공량 기준 */
export function RemainingLine({ remaining }: { remaining: QuotaRemaining | null }) {
  // 이번 달이 아닌 달을 볼 때 등 값이 없으면 자리만 둔다
  if (!remaining) return <span />;
  return (
    <span className="text-sm text-muted" data-testid="remaining-line">
      이번 달 남은 횟수{" "}
      <strong className={remaining.remaining === 0 ? "text-red-700" : "text-ink"}>
        {remaining.remaining} / {remaining.limit}회
      </strong>
      {remaining.placeholder && " (임시 한도)"}
    </span>
  );
}
