"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { callAuthApi } from "./apiClient";

/** 인증 메일 다시 보내기 버튼 */
export function ResendVerificationButton() {
  const toast = useToast();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function resend() {
    setPending(true);
    const result = await callAuthApi<{ alreadyVerified?: boolean }>("/api/auth/verify-email", "POST");
    setPending(false);
    if (!result.ok) {
      toast.show(result.message, "error");
      return;
    }
    if (result.data?.alreadyVerified) {
      toast.show("이메일 인증이 이미 끝났어요.", "success");
      router.refresh();
      return;
    }
    toast.show("인증 메일을 다시 보냈어요. 메일함을 확인해 주세요.", "success");
  }

  return (
    <Button size="sm" variant="secondary" onClick={resend} loading={pending}>
      인증 메일 다시 보내기
    </Button>
  );
}
