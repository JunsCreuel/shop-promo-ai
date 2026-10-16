"use client";

import Link from "next/link";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getClientAuth } from "@/lib/firebase/client";
import { authErrorCode, authErrorMessage } from "@/lib/auth/errors";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { startServerSession } from "./sessionClient";

/** 이메일·비밀번호 로그인 */
export function LoginForm({ next }: { next?: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const auth = getClientAuth();
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const idToken = await credential.user.getIdToken();
      const result = await startServerSession(idToken, { next });
      // 브라우저 쪽 로그인 상태는 남기지 않는다 (세션은 서버 쿠키로)
      await signOut(auth);
      if (!result.ok) {
        setError(result.message ?? "로그인하지 못했어요.");
        setPending(false);
        return;
      }
      router.replace(result.redirectTo ?? "/dashboard");
      router.refresh();
    } catch (err) {
      setError(authErrorMessage(authErrorCode(err)));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="danger">{error}</Notice>}
      <FormField label="이메일" htmlFor="login-email">
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
        />
      </FormField>
      <FormField label="비밀번호" htmlFor="login-password">
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </FormField>
      <Button type="submit" block size="lg" loading={pending}>
        로그인
      </Button>
      <p className="text-center text-sm">
        <Link href="/reset-password" className="text-muted underline underline-offset-2 hover:text-ink">
          비밀번호를 잊으셨나요?
        </Link>
      </p>
      <p className="text-center text-sm text-muted">
        아직 회원이 아니신가요?{" "}
        <Link href="/signup" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
          회원가입
        </Link>
      </p>
    </form>
  );
}
