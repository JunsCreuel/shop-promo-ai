import type { Metadata } from "next";
import { requireDashboardShop } from "@/lib/auth/context";
import { defaultBillingDeps } from "@/lib/billing/deps";
import { cardAuthFailMessage } from "@/lib/billing/toss/messages";
import { loadBillingPageData } from "@/lib/billing/view";
import { Notice, PageHeader } from "@/components/ui";
import { CurrentPlanCard } from "./_components/CurrentPlanCard";
import { PaymentHistory } from "./_components/PaymentHistory";
import { PendingCheckout } from "./_components/PendingCheckout";
import { PlanPicker } from "./_components/PlanPicker";

export const metadata: Metadata = { title: "요금제·결제" };

/**
 * /dashboard/billing — 요금제·결제 (모듈 F)
 * 지금 요금제와 상태, 다음 결제일, 요금제 비교(가격은 설정값만, 없으면 "가격 준비 중"), 시작·변경·해지, 결제 내역.
 * 화면에는 view.ts 가 고른 값만 넘긴다 (결제 키·주문번호·매니저 메모 없음).
 * 매니저가 "대신 수정하기"로 들어오면 보기만 한다 (결제·해지는 원장님 본인만).
 */
export default async function BillingPage({ searchParams }: PageProps<"/dashboard/billing">) {
  const { shop, actingAs } = await requireDashboardShop();
  const params = await searchParams;

  // 카드 등록창에서 실패해 돌아온 경우 (?card=fail&code=...). 토스가 준 문장은 보여 주지 않고 코드로만 안내
  const rawCode = typeof params.code === "string" && /^[A-Z_]{1,60}$/.test(params.code) ? params.code : null;
  const cardFailMessage = params.card === "fail" ? cardAuthFailMessage(rawCode) : null;

  const data = await loadBillingPageData(shop, actingAs, defaultBillingDeps());

  return (
    <div className="space-y-5">
      <PageHeader title="요금제·결제" description="요금제를 고르고 결제 내역을 확인해요." />

      {cardFailMessage && (
        <Notice tone="warning" title="카드 등록을 마치지 못했어요">
          {cardFailMessage}
        </Notice>
      )}
      {actingAs === "manager" && (
        <Notice tone="info" title="매니저 모드에서는 보기만 할 수 있어요">
          결제·요금제 변경·해지는 원장님 계정에서만 할 수 있어요. 계좌이체로 받은 가게는 관리자 화면의 가게 상세에서 수동으로 켜 주세요.
        </Notice>
      )}
      {!data.cardBilling && (
        <Notice tone="info" title="카드 결제 준비 중이에요">
          지금은 카드 자동결제를 준비하고 있어요. 그동안은 계좌이체로 받고, 담당 매니저가 입금을 확인한 뒤 요금제를 직접 켜 드려요.
        </Notice>
      )}
      {data.testMode && (
        <Notice tone="warning" title="시험 결제 모드">
          시험용 결제 키를 쓰고 있어요. 카드를 등록해도 실제로 돈이 나가지 않아요.
        </Notice>
      )}
      {data.openCheckoutId && <PendingCheckout shopId={data.shopId} checkoutId={data.openCheckoutId} />}

      <CurrentPlanCard data={data} />

      <section aria-labelledby="plan-list-title">
        <h2 id="plan-list-title" className="mb-3 text-[17px] font-bold text-ink">
          요금제 비교
        </h2>
        <PlanPicker
          shopId={data.shopId}
          plans={data.plans}
          actions={data.actions}
          cardBilling={data.cardBilling}
          viewer={data.viewer}
          nextBillingLabel={data.current?.nextBillingLabel ?? null}
          currentPlanId={data.current?.usable ? data.current.plan : null}
        />
      </section>

      <PaymentHistory payments={data.payments} manual={data.current?.provider === "manual"} />
    </div>
  );
}
