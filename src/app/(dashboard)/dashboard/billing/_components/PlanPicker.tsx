"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BillingActionFlags } from "@/lib/billing/rules";
import type { BillingPlanView } from "@/lib/billing/clientTypes";
import type { PlanId } from "@/lib/types";
import { Badge, Button, Icon, Modal, useToast } from "@/components/ui";
import { cn } from "@/lib/utils/cn";
import { changePlanRequest, startCheckoutRequest } from "./billingApi";
import { openCardRegistration, openFailMessage } from "./tossSdk";

/**
 * 요금제 비교 + 고르기.
 * - 구독이 없으면: "이 요금제로 시작하기" → 카드 등록(토스 창) → 첫 달 결제
 * - 카드 구독 중이면: "다음 결제일부터 바꾸기"
 * - 결제 준비 전이면 버튼 대신 "결제 준비 중"
 * 버튼을 숨기는 것은 편의일 뿐, 서버가 같은 규칙으로 다시 확인한다.
 */

type Dialog = { kind: "subscribe"; plan: BillingPlanView } | { kind: "change"; plan: BillingPlanView } | null;

export function PlanPicker({
  shopId,
  plans,
  actions,
  cardBilling,
  viewer,
  nextBillingLabel,
  currentPlanId,
}: {
  shopId: string;
  plans: BillingPlanView[];
  actions: BillingActionFlags;
  cardBilling: boolean;
  viewer: "owner" | "manager";
  nextBillingLabel: string | null;
  currentPlanId: PlanId | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);

  async function subscribe(plan: BillingPlanView) {
    setBusy(true);
    const res = await startCheckoutRequest(shopId, "subscribe", plan.id);
    if (!res.ok) {
      setBusy(false);
      toast.show(res.message, "error");
      return;
    }
    try {
      await openCardRegistration(res.checkout);
      // 큰 화면: 창이 뜬 뒤 등록이 끝나면 토스가 성공 주소로 이동시킨다
    } catch (err) {
      toast.show(openFailMessage(err), "error");
      setBusy(false);
    }
  }

  async function changePlan(planId: PlanId) {
    setBusy(true);
    const res = await changePlanRequest(shopId, planId);
    setBusy(false);
    setDialog(null);
    if (!res.ok) {
      toast.show(res.message, "error");
      return;
    }
    toast.show(res.message, "success");
    router.refresh();
  }

  return (
    <>
      <ul className="grid gap-4 lg:grid-cols-3" aria-label="요금제 목록">
        {plans.map((plan) => (
          <li
            key={plan.id}
            className={cn(
              "flex flex-col rounded-2xl border bg-surface p-5",
              plan.isCurrent ? "border-brand-500 ring-1 ring-brand-500" : "border-line",
            )}
            data-testid={`plan-${plan.id}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[17px] font-bold text-ink">{plan.name}</h3>
              {plan.isCurrent && <Badge tone="brand">지금 요금제</Badge>}
              {plan.isPending && <Badge tone="info">다음 결제일부터</Badge>}
              {plan.includesManagerVisit && <Badge tone="neutral">매니저 방문</Badge>}
            </div>
            <p className="mt-2 text-[17px] font-semibold text-ink">{plan.priceLabel}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{plan.summary}</p>
            <ul className="mt-4 flex-1 space-y-2">
              {plan.highlights.map((item) => (
                <li key={item} className="flex gap-2 text-[15px] leading-snug text-ink">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            {viewer === "owner" && (
              <div className="mt-5">
                <PlanButton
                  plan={plan}
                  actions={actions}
                  cardBilling={cardBilling}
                  busy={busy}
                  onSubscribe={() => setDialog({ kind: "subscribe", plan })}
                  onChange={() => setDialog({ kind: "change", plan })}
                  onUndoChange={() => currentPlanId && changePlan(currentPlanId)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>

      <Modal
        open={dialog?.kind === "subscribe"}
        onClose={() => !busy && setDialog(null)}
        title={dialog ? `${dialog.plan.name} 요금제 시작하기` : ""}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)} disabled={busy}>
              닫기
            </Button>
            <Button onClick={() => dialog && subscribe(dialog.plan)} loading={busy}>
              카드 등록하고 결제하기
            </Button>
          </>
        }
      >
        {dialog && (
          <div className="space-y-3 text-[15px] leading-relaxed">
            <p>
              <strong>{dialog.plan.priceLabel}</strong>
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted">
              <li>카드를 등록하면 오늘 첫 달 요금이 결제돼요.</li>
              <li>그 뒤로는 매달 같은 날 자동으로 결제돼요.</li>
              <li>언제든 해지할 수 있고, 해지해도 결제한 기간이 끝날 때까지 그대로 쓸 수 있어요.</li>
              <li>카드 번호는 토스페이먼츠 창에만 입력돼요. 저희 서버에는 카드 번호가 저장되지 않아요.</li>
            </ul>
          </div>
        )}
      </Modal>

      <Modal
        open={dialog?.kind === "change"}
        onClose={() => !busy && setDialog(null)}
        title={dialog ? `${dialog.plan.name} 요금제로 바꾸기` : ""}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)} disabled={busy}>
              닫기
            </Button>
            <Button onClick={() => dialog && changePlan(dialog.plan.id)} loading={busy}>
              바꾸기
            </Button>
          </>
        }
      >
        {dialog && (
          <div className="space-y-2 text-[15px] leading-relaxed">
            <p>
              {nextBillingLabel ? `${nextBillingLabel} 결제부터` : "다음 결제부터"} <strong>{dialog.plan.name}</strong>(
              {dialog.plan.priceLabel})으로 결제되고, 그때부터 바뀐 요금제를 쓸 수 있어요.
            </p>
            <p className="text-muted">지금 쓰는 기간은 그대로예요. 오늘 따로 결제되지 않아요.</p>
          </div>
        )}
      </Modal>
    </>
  );
}

function PlanButton({
  plan,
  actions,
  cardBilling,
  busy,
  onSubscribe,
  onChange,
  onUndoChange,
}: {
  plan: BillingPlanView;
  actions: BillingActionFlags;
  cardBilling: boolean;
  busy: boolean;
  onSubscribe: () => void;
  onChange: () => void;
  onUndoChange: () => void;
}) {
  if (plan.isCurrent) {
    return (
      <Button variant="secondary" block disabled>
        지금 쓰는 요금제
      </Button>
    );
  }
  if (!cardBilling) {
    return (
      <Button variant="secondary" block disabled>
        결제 준비 중
      </Button>
    );
  }
  if (!plan.purchasable) {
    return (
      <Button variant="secondary" block disabled>
        가격 준비 중
      </Button>
    );
  }
  if (actions.canSubscribe) {
    return (
      <Button block onClick={onSubscribe} disabled={busy}>
        이 요금제로 시작하기
      </Button>
    );
  }
  if (actions.canChangePlan) {
    if (plan.isPending) {
      return (
        <Button variant="secondary" block onClick={onUndoChange} loading={busy}>
          변경 예약 취소
        </Button>
      );
    }
    return (
      <Button variant="secondary" block onClick={onChange} disabled={busy}>
        다음 결제일부터 바꾸기
      </Button>
    );
  }
  return null;
}
