"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { callAuthApi } from "@/components/auth/apiClient";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

/** 모든 기기에서 로그아웃 (이 기기도 포함) */
export function SignOutAllButton() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function signOutAll() {
    setPending(true);
    const result = await callAuthApi("/api/auth/sessions", "DELETE");
    if (!result.ok) {
      setPending(false);
      toast.show(result.message, "error");
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        모든 기기에서 로그아웃
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="모든 기기에서 로그아웃할까요?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              취소
            </Button>
            <Button onClick={signOutAll} loading={pending}>
              로그아웃
            </Button>
          </>
        }
      >
        <p className="text-[15px] text-ink">이 기기를 포함해 로그인한 모든 곳에서 로그아웃돼요. 다시 로그인하면 계속 쓸 수 있어요.</p>
      </Modal>
    </>
  );
}
