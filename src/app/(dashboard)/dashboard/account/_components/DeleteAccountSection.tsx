"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { callAuthApi } from "@/components/auth/apiClient";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { DELETE_CONFIRM_TEXT } from "@/lib/security/schemas";

/** 회원 탈퇴: 비밀번호 + "탈퇴합니다" 를 입력해야 지운다 */
export function DeleteAccountSection() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const canSubmit = password.length > 0 && confirmText.trim() === DELETE_CONFIRM_TEXT;

  function close() {
    setOpen(false);
    setPassword("");
    setConfirmText("");
    setError(null);
  }

  async function deleteAccount() {
    if (!canSubmit) return;
    setPending(true);
    setError(null);
    const result = await callAuthApi("/api/auth/account", "DELETE", { password, confirmText: confirmText.trim() });
    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }
    router.replace("/login?deleted=1");
    router.refresh();
  }

  return (
    <>
      <ul className="mb-3 list-disc space-y-1 pl-5 text-sm text-muted">
        <li>가게 정보·페이지·배너 문구·글·사진이 모두 지워지고, 가게 주소도 더는 열리지 않아요.</li>
        <li>결제 기록은 법(전자상거래법)에 따라 정해진 기간 동안 보관한 뒤 지워요.</li>
        <li>정기결제를 쓰고 계셨다면 먼저 요금제 화면에서 해지해 주세요.</li>
        <li>필요하면 먼저 &quot;내 데이터 다운로드&quot;로 받아 두세요.</li>
      </ul>
      <Button variant="danger" onClick={() => setOpen(true)}>
        회원 탈퇴
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="정말 탈퇴할까요?"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              취소
            </Button>
            <Button variant="danger" onClick={deleteAccount} loading={pending} disabled={!canSubmit}>
              탈퇴하기
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <Notice tone="danger">{error}</Notice>}
          <p className="text-[15px] text-ink">지운 데이터는 되돌릴 수 없어요.</p>
          <FormField label="비밀번호" htmlFor="delete-password">
            <Input id="delete-password" type="password" autoComplete="current-password" maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>
          <FormField label={`확인을 위해 "${DELETE_CONFIRM_TEXT}" 를 입력해 주세요`} htmlFor="delete-confirm">
            <Input id="delete-confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={DELETE_CONFIRM_TEXT} />
          </FormField>
        </div>
      </Modal>
    </>
  );
}
