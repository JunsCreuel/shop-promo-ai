"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Card, Icon, Spinner } from "@/components/ui";
import { confirmCheckoutRequest } from "../_components/billingApi";

/**
 * 카드 등록 뒤 서버에 "결제 확인"을 한 번 부르고 결과를 보여 준다.
 * 새로고침·두 번 눌러도 서버가 같은 결과를 돌려준다 (두 번 결제되지 않음).
 */

type ViewState =
  | { kind: "working" }
  | { kind: "done"; message: string }
  | { kind: "pending"; message: string }
  | { kind: "failed"; message: string };

export function ConfirmCheckout({
  shopId,
  checkoutId,
  customerKey,
  authKey,
}: {
  shopId: string;
  checkoutId: string;
  customerKey?: string;
  authKey?: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<ViewState>({ kind: "working" });
  const started = useRef(false);

  const confirm = useCallback(async () => {
    setState({ kind: "working" });
    const res = await confirmCheckoutRequest({ shopId, checkoutId, customerKey, authKey });
    if (!res.ok) setState({ kind: "failed", message: res.message });
    else if (res.status === "pending") setState({ kind: "pending", message: res.message });
    else setState({ kind: "done", message: res.message });
  }, [shopId, checkoutId, customerKey, authKey]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // 주소창·방문 기록에서 일회용 인증 키를 지운다
    window.history.replaceState(null, "", `/dashboard/billing/success?checkout=${encodeURIComponent(checkoutId)}`);
    void confirm();
  }, [checkoutId, confirm]);

  function goBack() {
    router.replace("/dashboard/billing");
    router.refresh();
  }

  return (
    <Card>
      <div className="flex flex-col items-center px-2 py-6 text-center" aria-live="polite">
        {state.kind === "working" && (
          <>
            <Spinner className="h-8 w-8 text-brand-600" label="결제 확인 중" />
            <p className="mt-4 text-[17px] font-bold text-ink">결제를 확인하고 있어요</p>
            <p className="mt-1.5 text-[15px] text-muted">잠시만 기다려 주세요. 이 화면을 닫지 말아 주세요.</p>
          </>
        )}
        {state.kind === "done" && (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Icon name="check" className="h-6 w-6" />
            </span>
            <p className="mt-4 text-[17px] font-bold text-ink" data-testid="billing-confirm-result">
              {state.message}
            </p>
            <Button className="mt-6" onClick={goBack}>
              요금제·결제 보기
            </Button>
          </>
        )}
        {state.kind === "pending" && (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
              <Icon name="info" className="h-6 w-6" />
            </span>
            <p className="mt-4 text-[17px] font-bold text-ink">아직 결과를 모르고 있어요</p>
            <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-muted">{state.message}</p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button onClick={() => void confirm()}>다시 확인하기</Button>
              <Button variant="secondary" onClick={goBack}>
                나중에 확인하기
              </Button>
            </div>
          </>
        )}
        {state.kind === "failed" && (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
              <Icon name="alert" className="h-6 w-6" />
            </span>
            <p className="mt-4 text-[17px] font-bold text-ink">결제를 마치지 못했어요</p>
            <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-muted" data-testid="billing-confirm-error">
              {state.message}
            </p>
            <ButtonLink href="/dashboard/billing" variant="secondary" className="mt-6">
              요금제·결제로 돌아가기
            </ButtonLink>
          </>
        )}
      </div>
    </Card>
  );
}
