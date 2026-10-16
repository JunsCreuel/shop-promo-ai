"use client";

import Link from "next/link";
import { createUserWithEmailAndPassword, signOut, updateProfile } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getClientAuth } from "@/lib/firebase/client";
import { authErrorCode, authErrorMessage } from "@/lib/auth/errors";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { startServerSession } from "./sessionClient";

/** 원장님 회원가입: 이름·연락처·이메일·비밀번호 */
export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function validate(): string | null {
    if (!name.trim()) return "이름을 입력해 주세요.";
    if (!email.trim()) return "이메일을 입력해 주세요.";
    if (password.length < 6) return "비밀번호는 6자 이상으로 정해 주세요.";
    if (password !== passwordConfirm) return "비밀번호 확인이 맞지 않아요.";
    return null;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setPending(true);
    try {
      const auth = getClientAuth();
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(credential.user, { displayName: name.trim() });
      const idToken = await credential.user.getIdToken();
      const result = await startServerSession(idToken, { profile: { name: name.trim(), phone: phone.trim() } });
      await signOut(auth);
      if (!result.ok) {
        setError(result.message ?? "가입을 마치지 못했어요.");
        setPending(false);
        return;
      }
      // 가게가 없는 원장님은 서버가 /dashboard/shop 으로 보내 준다.
      router.replace(result.redirectTo ?? "/dashboard/shop");
      router.refresh();
    } catch (err) {
      setError(authErrorMessage(authErrorCode(err)));
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="danger">{error}</Notice>}
      <FormField label="이름" htmlFor="signup-name" required>
        <Input id="signup-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" />
      </FormField>
      <FormField label="휴대폰 번호" htmlFor="signup-phone" help="매니저 방문이나 결제 안내 때 연락드려요.">
        <Input
          id="signup-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="010-0000-0000"
        />
      </FormField>
      <FormField label="이메일" htmlFor="signup-email" required>
        <Input
          id="signup-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </FormField>
      <FormField label="비밀번호" htmlFor="signup-password" required help="6자 이상">
        <Input
          id="signup-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </FormField>
      <FormField label="비밀번호 확인" htmlFor="signup-password-confirm" required>
        <Input
          id="signup-password-confirm"
          type="password"
          autoComplete="new-password"
          value={passwordConfirm}
          onChange={(e) => setPasswordConfirm(e.target.value)}
        />
      </FormField>
      <Button type="submit" block size="lg" loading={pending}>
        가입하기
      </Button>
      <p className="text-center text-sm text-muted">
        이미 회원이신가요?{" "}
        <Link href="/login" className="font-semibold text-brand-700 underline-offset-2 hover:underline">
          로그인
        </Link>
      </p>
    </form>
  );
}
