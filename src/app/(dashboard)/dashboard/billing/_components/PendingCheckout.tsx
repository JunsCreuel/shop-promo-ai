"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Notice, useToast } from "@/components/ui";
import { confirmCheckoutRequest } from "./billingApi";

/** 첫 결제 결과를 아직 모를 때 (네트워크 문제 등): "결과 확인하기" 를 누르면 같은 주문번호로 다시 확인한다 */
export function PendingCheckout({ shopId, checkoutId }: { shopId: string; checkoutId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function check() {
    setBusy(true);
    const res = await confirmCheckoutRequest({ shopId, checkoutId });
    setBusy(false);
    if (!res.ok) {
      toast.show(res.message, "error");
      router.refresh();
      return;
    }
    toast.show(res.message, res.status === "pending" ? "default" : "success");
    router.refresh();
  }

  return (
    <Notice tone="warning" title="첫 결제 결과를 확인하고 있어요">
      <p>결제가 됐는지 아직 확인하지 못했어요. 다시 확인해도 두 번 결제되지는 않아요.</p>
      <Button size="sm" className="mt-3" onClick={check} loading={busy}>
        결과 확인하기
      </Button>
    </Notice>
  );
}
