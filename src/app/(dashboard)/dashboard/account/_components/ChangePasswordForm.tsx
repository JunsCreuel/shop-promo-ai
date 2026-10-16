"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { callAuthApi } from "@/components/auth/apiClient";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { PASSWORD_RULE_TEXT, passwordPolicyProblem } from "@/lib/security/password";

/** 비밀번호 바꾸기 (지금 비밀번호로 다시 확인) */
export function ChangePasswordForm() {
  const router = useRouter();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!current) return setError("지금 비밀번호를 입력해 주세요.");
    const problem = passwordPolicyProblem(next);
    if (problem) return setError(problem);
    if (next !== confirm) return setError("새 비밀번호 확인이 맞지 않아요.");
    setError(null);
    setPending(true);
    const result = await callAuthApi<{ relogin?: boolean }>("/api/auth/password", "POST", {
      currentPassword: current,
      newPassword: next,
    });
    setPending(false);
    if (!result.ok) return setError(result.message);
    setCurrent("");
    setNext("");
    setConfirm("");
    if (result.data?.relogin) {
      router.replace("/login");
      return;
    }
    toast.show("비밀번호를 바꿨어요.", "success");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="danger">{error}</Notice>}
      <FormField label="지금 비밀번호" htmlFor="pw-current">
        <Input id="pw-current" type="password" autoComplete="current-password" maxLength={128} value={current} onChange={(e) => setCurrent(e.target.value)} />
      </FormField>
      <FormField label="새 비밀번호" htmlFor="pw-new" help={PASSWORD_RULE_TEXT}>
        <Input id="pw-new" type="password" autoComplete="new-password" maxLength={128} value={next} onChange={(e) => setNext(e.target.value)} />
      </FormField>
      <FormField label="새 비밀번호 확인" htmlFor="pw-confirm">
        <Input id="pw-confirm" type="password" autoComplete="new-password" maxLength={128} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </FormField>
      <Button type="submit" loading={pending}>
        비밀번호 바꾸기
      </Button>
    </form>
  );
}
