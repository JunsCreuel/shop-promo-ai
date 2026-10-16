import type { BillingPageData } from "@/lib/billing/clientTypes";
import { Badge, Card, Notice } from "@/components/ui";
import { SubscriptionActions } from "./SubscriptionActions";

/** "지금 요금제" 카드: 상태, 결제 방법, 다음 결제일, 이용 기간, 안내 */
export function CurrentPlanCard({ data }: { data: BillingPageData }) {
  const { current, viewer, cardBilling, actions } = data;

  if (!current) {
    return (
      <Card title="지금 요금제">
        <p className="text-[17px] font-bold text-ink">아직 결제 전이에요</p>
        <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
          {cardBilling
            ? "아래에서 요금제를 골라 시작해 주세요. 카드를 등록하면 바로 쓸 수 있어요."
            : "카드 결제를 준비하는 동안에는 담당 매니저가 계좌이체 입금을 확인한 뒤 요금제를 켜 드려요."}
        </p>
      </Card>
    );
  }

  const paymentMethod =
    current.provider === "manual"
      ? "계좌이체 (담당 매니저가 확인)"
      : current.card
        ? `${current.card.company ? `${current.card.company} ` : ""}카드 · 끝자리 ${current.card.numberTail || "-"}`
        : "카드 자동결제";

  return (
    <Card title="지금 요금제">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[20px] font-bold text-ink" data-testid="billing-current-plan">
          {current.planName}
        </p>
        <Badge tone={current.statusTone}>{current.statusLabel}</Badge>
      </div>

      <dl className="mt-4 divide-y divide-line rounded-xl border border-line text-[15px]">
        <Row label="결제 방법" value={paymentMethod} />
        {current.nextBillingLabel && <Row label="다음 결제일" value={current.nextBillingLabel} />}
        <Row
          label="이용 기간"
          value={current.periodEndLabel ? `${current.periodEndLabel}까지` : current.provider === "manual" ? "매니저가 정한 기간" : "-"}
        />
      </dl>

      <div className="mt-4 space-y-3">
        {current.pastDue && (
          <Notice tone="danger" title="결제가 되지 않았어요">
            카드 한도나 잔액을 확인하거나 다른 카드로 바꿔 주세요.
            {current.graceEndLabel ? ` ${current.graceEndLabel}까지 결제되지 않으면 해지돼요.` : ""} 그동안은 그대로 쓸 수 있어요.
          </Notice>
        )}
        {current.cancelScheduled && (
          <Notice tone="warning" title="해지 예약됨">
            {current.periodEndLabel ? `${current.periodEndLabel}까지` : "이용 기간이 끝날 때까지"} 그대로 쓸 수 있고, 그 뒤로는 결제되지 않아요.
          </Notice>
        )}
        {current.pendingPlanName && (
          <Notice tone="info" title="요금제 변경 예약">
            {current.nextBillingLabel ? `${current.nextBillingLabel}부터` : "다음 결제일부터"} {current.pendingPlanName} 요금제로 바뀌어요.
          </Notice>
        )}
        {current.provider === "manual" && current.usable && (
          <Notice tone="info">
            담당 매니저가 직접 관리하는 구독이에요. 요금제를 바꾸거나 해지하려면 담당 매니저에게 말씀해 주세요.
          </Notice>
        )}
        {current.manualPeriodOver && current.usable && (
          <Notice tone="warning" title="이용 기간이 끝났어요">
            입금이 확인되면 매니저가 기간을 늘려 드려요. 며칠 안에 확인되지 않으면 가게 페이지가 안내 화면으로 바뀌어요.
          </Notice>
        )}
        {!current.usable && (
          <Notice tone="warning" title="구독이 끝났어요">
            가게 페이지는 안내 화면으로 바뀌었어요. 다시 쓰려면 아래에서 요금제를 골라 주세요.
          </Notice>
        )}
      </div>

      {viewer === "owner" && (
        <SubscriptionActions shopId={data.shopId} actions={actions} periodEndLabel={current.periodEndLabel} pastDue={current.pastDue} />
      )}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-semibold text-ink">{value}</dd>
    </div>
  );
}
