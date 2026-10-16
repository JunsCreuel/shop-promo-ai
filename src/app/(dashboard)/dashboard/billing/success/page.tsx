import type { Metadata } from "next";
import { requireDashboardShop } from "@/lib/auth/context";
import { CHECKOUT_ID_PATTERN, CUSTOMER_KEY_PATTERN } from "@/lib/billing/ids";
import { ButtonLink, Notice, PageHeader } from "@/components/ui";
import { ConfirmCheckout } from "./ConfirmCheckout";

/**
 * /dashboard/billing/success — 토스 카드 등록창에서 성공하고 돌아오는 곳.
 * 토스가 ?customerKey=..&authKey=.. 를 붙여 준다. 이 화면은 값 모양만 확인하고,
 * 진짜 확인(로그인한 원장님·checkout·customerKey)과 결제는 POST /api/billing/confirm 이 서버에서 한다.
 * authKey 가 다른 사이트로 새지 않게 referrer 를 보내지 않는다.
 */
export const metadata: Metadata = { title: "결제 확인", referrer: "no-referrer" };

const AUTH_KEY_PATTERN = /^[\x21-\x7E]{1,300}$/;

function one(value: string | string[] | undefined): string | null {
  return typeof value === "string" ? value : null;
}

export default async function BillingSuccessPage({ searchParams }: PageProps<"/dashboard/billing/success">) {
  const { shop, actingAs } = await requireDashboardShop();
  const params = await searchParams;
  const checkoutId = one(params.checkout);
  const customerKey = one(params.customerKey);
  const authKey = one(params.authKey);

  const valid =
    checkoutId !== null &&
    CHECKOUT_ID_PATTERN.test(checkoutId) &&
    (customerKey === null || CUSTOMER_KEY_PATTERN.test(customerKey)) &&
    (authKey === null || AUTH_KEY_PATTERN.test(authKey));

  if (actingAs !== "owner" || !valid) {
    return (
      <div className="space-y-5">
        <PageHeader title="결제 확인" />
        <Notice tone="warning" title="결제를 확인할 수 없어요">
          {actingAs !== "owner" ? "결제는 원장님 계정에서만 할 수 있어요." : "주소가 올바르지 않아요. 요금제·결제 화면에서 다시 시도해 주세요."}
        </Notice>
        <ButtonLink href="/dashboard/billing" variant="secondary">
          요금제·결제로 돌아가기
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="결제 확인" />
      <ConfirmCheckout shopId={shop.id} checkoutId={checkoutId} customerKey={customerKey ?? undefined} authKey={authKey ?? undefined} />
    </div>
  );
}
