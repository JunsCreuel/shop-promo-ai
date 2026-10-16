"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { BillingActionFlags } from "@/lib/billing/rules";
import { Button, Modal, useToast } from "@/components/ui";
import { cancelRequest, resumeRequest, startCheckoutRequest } from "./billingApi";
import { openCardRegistration, openFailMessage } from "./tossSdk";

/** 지금 구독 카드 아래 버튼: 카드 바꾸기, 해지, 해지 취소 (원장님만 보임) */
export function SubscriptionActions({
  shopId,
  actions,
  periodEndLabel,
  pastDue,
}: {
  shopId: string;
  actions: BillingActionFlags;
  periodEndLabel: string | null;
  pastDue: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState<null | "card" | "cancel" | "resume">(null);

  if (!actions.canUpdateCard && !actions.canCancel && !actions.canResume) return null;

  async function updateCard() {
    setBusy("card");
    const res = await startCheckoutRequest(shopId, "card");
    if (!res.ok) {
      setBusy(null);
      toast.show(res.message, "error");
      return;
    }
    try {
      await openCardRegistration(res.checkout);
    } catch (err) {
      toast.show(openFailMessage(err), "error");
      setBusy(null);
    }
  }

  async function run(kind: "cancel" | "resume") {
    setBusy(kind);
    const res = kind === "cancel" ? await cancelRequest(shopId) : await resumeRequest(shopId);
    setBusy(null);
    setConfirmCancel(false);
    if (!res.ok) {
      toast.show(res.message, "error");
      return;
    }
    toast.show(res.message, "success");
    router.refresh();
  }

  return (
    <div className="mt-5 flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:flex-wrap">
      {actions.canResume && (
        <Button onClick={() => run("resume")} loading={busy === "resume"} disabled={busy !== null}>
          해지 취소하기
        </Button>
      )}
      {actions.canUpdateCard && (
        <Button variant={pastDue ? "primary" : "secondary"} onClick={updateCard} loading={busy === "card"} disabled={busy !== null}>
          {pastDue ? "카드 바꾸고 다시 결제하기" : "결제 카드 바꾸기"}
        </Button>
      )}
      {actions.canCancel && (
        <Button variant="ghost" className="text-red-700 hover:bg-red-50" onClick={() => setConfirmCancel(true)} disabled={busy !== null}>
          해지하기
        </Button>
      )}

      <Modal
        open={confirmCancel}
        onClose={() => busy === null && setConfirmCancel(false)}
        title="해지할까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmCancel(false)} disabled={busy !== null}>
              그대로 쓰기
            </Button>
            <Button variant="danger" onClick={() => run("cancel")} loading={busy === "cancel"}>
              해지하기
            </Button>
          </>
        }
      >
        <div className="space-y-2 text-[15px] leading-relaxed">
          {pastDue ? (
            <p>결제가 밀려 있어서 해지하면 바로 끝나요. 가게 페이지는 안내 화면으로 바뀌어요.</p>
          ) : (
            <p>
              {periodEndLabel ? `${periodEndLabel}까지는` : "지금 결제한 기간이 끝날 때까지는"} 그대로 쓸 수 있고, 그 뒤로는 결제되지 않아요.
              기간이 끝나면 가게 페이지는 안내 화면으로 바뀌어요.
            </p>
          )}
          {!pastDue && <p className="text-muted">마음이 바뀌면 기간이 끝나기 전에 &ldquo;해지 취소하기&rdquo;를 누르면 돼요.</p>}
        </div>
      </Modal>
    </div>
  );
}
