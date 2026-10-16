import type { BillingPaymentView } from "@/lib/billing/clientTypes";
import { Badge, Card } from "@/components/ui";

/** 결제 내역 (최근 24건) */
export function PaymentHistory({ payments, manual }: { payments: BillingPaymentView[]; manual: boolean }) {
  return (
    <Card title="결제 내역" description="최근 결제부터 보여 드려요." flush>
      {payments.length === 0 ? (
        <p className="px-5 pb-5 text-[15px] text-muted">
          아직 결제 내역이 없어요.
          {manual && " 계좌이체 입금 내역은 담당 매니저가 따로 확인해요."}
        </p>
      ) : (
        <ul className="divide-y divide-line border-t border-line" data-testid="payment-history">
          {payments.map((p) => (
            <li key={p.id} className="flex items-start justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-ink">{p.planName} 요금제</p>
                <p className="mt-0.5 text-sm text-muted">
                  {p.dateLabel} · {p.methodLabel}
                </p>
                {p.failureMessage && <p className="mt-1 text-sm text-red-700">{p.failureMessage}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-[15px] font-semibold text-ink">{p.amountLabel}</span>
                <Badge tone={p.statusTone}>{p.statusLabel}</Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
