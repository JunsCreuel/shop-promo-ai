"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearOrderDraft } from "@/components/auto-banner/formDraft";
import { forgetKept } from "@/components/studio/made";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { DELETE_CONFIRM_TEXT } from "@/lib/security/schemas";
import { callAuthApi } from "./apiClient";

/** 회원 탈퇴: "탈퇴합니다" 를 적어야 지운다. 로그인한 지 오래됐으면(401) 다시 로그인부터 */
export function DeleteAccountButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [pending, setPending] = useState(false);
  const loginAgain = error?.status === 401;

  function close() {
    if (pending) return;
    setOpen(false);
    setConfirmText("");
    setError(null);
  }

  async function submit() {
    setPending(true);
    if (loginAgain) {
      await callAuthApi("/api/auth/session", "DELETE");
      router.replace("/login?next=/me");
      router.refresh();
      return;
    }
    setError(null);
    const result = await callAuthApi("/api/auth/account", "DELETE", {
      confirmText: confirmText.trim(),
    });
    if (!result.ok) {
      setPending(false);
      setError(result);
      return;
    }
    clearOrderDraft();
    await forgetKept();
    router.replace("/login?deleted=1");
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mx-auto flex h-11 items-center px-3 text-sm text-muted underline underline-offset-2 hover:text-ink"
      >
        회원 탈퇴
      </button>
      <Modal
        open={open}
        onClose={close}
        title="정말 탈퇴할까요?"
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={pending}>
              취소
            </Button>
            <Button
              variant={loginAgain ? "primary" : "danger"}
              onClick={() => void submit()}
              loading={pending}
              disabled={!loginAgain && confirmText.trim() !== DELETE_CONFIRM_TEXT}
            >
              {loginAgain ? "다시 로그인" : "탈퇴하기"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <Notice tone="danger">{error.message}</Notice>}
          <p className="text-base text-ink">
            디자인과 사진, 잔여 이용 횟수가 모두 지워지고 되돌릴 수 없어요.
          </p>
          <FormField label={`"${DELETE_CONFIRM_TEXT}"를 적어 주세요`} htmlFor="delete-confirm">
            <Input
              id="delete-confirm"
              autoComplete="off"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
            />
          </FormField>
        </div>
      </Modal>
    </>
  );
}
