"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { callAuthApi } from "./apiClient";

/** 비밀번호 찾기: 이메일을 넣으면 재설정 메일을 보낸다. 가입 여부와 상관없이 같은 안내를 보여 준다. */
export function PasswordResetForm() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setError("이메일을 입력해 주세요.");
      return;
    }
    setError(null);
    setPending(true);
    const result = await callAuthApi("/api/auth/password-reset", "POST", { email: email.trim() });
    setPending(false);
    if (!result.ok) {
      setError(result.status === 400 ? "이메일 주소 형식을 확인해 주세요." : result.message);
      return;
    }
    setDone(result.message);
  }

  if (done) {
    return (
      <div className="space-y-4">
        <Notice tone="success">{done}</Notice>
        <Link href="/login" className="block text-center text-sm font-semibold text-brand-700 underline-offset-2 hover:underline">
          로그인 화면으로
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="danger">{error}</Notice>}
      <FormField label="가입한 이메일" htmlFor="reset-email">
        <Input
          id="reset-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </FormField>
      <Button type="submit" block size="lg" loading={pending}>
        재설정 메일 받기
      </Button>
      <p className="text-center text-sm text-muted">
        <Link href="/login" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
          로그인 화면으로
        </Link>
      </p>
    </form>
  );
}
