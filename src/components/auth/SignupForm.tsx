"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { safeNextPath } from "@/lib/auth/roles";
import { PASSWORD_RULE_TEXT, passwordPolicyProblem } from "@/lib/security/password";
import { callAuthApi } from "./apiClient";

/**
 * 원장님 회원가입: 이름·연락처·이메일·비밀번호 + 약관 동의.
 * 서버(POST /api/auth/signup)가 다시 검사하고 계정을 만든다. 화면의 검사는 빨리 알려 드리려는 것.
 */
export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const allChecked = terms && privacy && marketing;

  function toggleAll(checked: boolean) {
    setTerms(checked);
    setPrivacy(checked);
    setMarketing(checked);
  }

  function validate(): string | null {
    if (!name.trim()) return "이름을 입력해 주세요.";
    if (!email.trim()) return "이메일을 입력해 주세요.";
    const problem = passwordPolicyProblem(password, email);
    if (problem) return problem;
    if (password !== passwordConfirm) return "비밀번호 확인이 맞지 않아요.";
    if (!terms || !privacy) return "필수 약관에 동의해 주세요.";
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
    const result = await callAuthApi<{ redirectTo?: string }>("/api/auth/signup", "POST", {
      email: email.trim(),
      password,
      name: name.trim(),
      phone: phone.trim(),
      consents: { terms, privacy, marketing },
    });
    if (!result.ok) {
      setError(result.message || "가입을 마치지 못했어요.");
      setPending(false);
      return;
    }
    // 가게가 없는 원장님은 가게 만들기 화면으로 (서버가 정해 준 곳, 우리 사이트 안인지 한 번 더 확인)
    router.replace(safeNextPath(result.data?.redirectTo) ?? "/dashboard/shop");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="danger">{error}</Notice>}
      <FormField label="이름" htmlFor="signup-name" required>
        <Input id="signup-name" autoComplete="name" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" />
      </FormField>
      <FormField label="휴대폰 번호" htmlFor="signup-phone" help="매니저 방문이나 결제 안내 때 연락드려요.">
        <Input
          id="signup-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="010-0000-0000"
        />
      </FormField>
      <FormField label="이메일" htmlFor="signup-email" required help="가입하면 이 주소로 인증 메일을 보내 드려요.">
        <Input
          id="signup-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </FormField>
      <FormField label="비밀번호" htmlFor="signup-password" required help={PASSWORD_RULE_TEXT}>
        <Input
          id="signup-password"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </FormField>
      <FormField label="비밀번호 확인" htmlFor="signup-password-confirm" required>
        <Input
          id="signup-password-confirm"
          type="password"
          autoComplete="new-password"
          maxLength={128}
          value={passwordConfirm}
          onChange={(e) => setPasswordConfirm(e.target.value)}
        />
      </FormField>

      <fieldset className="rounded-xl border border-line p-3">
        <legend className="sr-only">약관 동의</legend>
        <Checkbox id="consent-all" label={<b>모두 동의합니다</b>} checked={allChecked} onChange={(e) => toggleAll(e.target.checked)} />
        <div className="my-2 border-t border-line" />
        <Checkbox
          id="consent-terms"
          label={
            <>
              [필수] 이용약관 동의{" "}
              <ConsentLink href="/terms">보기</ConsentLink>
            </>
          }
          checked={terms}
          onChange={(e) => setTerms(e.target.checked)}
        />
        <Checkbox
          id="consent-privacy"
          label={
            <>
              [필수] 개인정보 수집·이용 동의{" "}
              <ConsentLink href="/privacy">보기</ConsentLink>
            </>
          }
          checked={privacy}
          onChange={(e) => setPrivacy(e.target.checked)}
        />
        <Checkbox
          id="consent-marketing"
          label="[선택] 마케팅 정보 수신 동의"
          description="새 기능·이벤트 소식을 이메일로 받아요. 동의하지 않아도 가입할 수 있어요."
          checked={marketing}
          onChange={(e) => setMarketing(e.target.checked)}
        />
      </fieldset>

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

function ConsentLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm text-brand-700 underline underline-offset-2">
      {children}
    </a>
  );
}
