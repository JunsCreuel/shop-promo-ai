"use client";

import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getClientAuth } from "@/lib/firebase/client";
import { authErrorCode, authErrorMessage } from "@/lib/auth/errors";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Notice } from "@/components/ui/Notice";
import { startServerSession } from "./sessionClient";

/**
 * 구글 로그인 (회원가입 겸용).
 * 1) 구글 창에서 로그인 → ID 토큰을 서버로 보내 세션 쿠키를 만든다.
 * 2) 처음 온 계정이면 서버가 consent_required 를 돌려준다 → 약관 동의를 받고 같은 토큰으로 한 번 더 보낸다
 *    (토큰은 로그인 5분 안에만 받으므로, 늦으면 구글 로그인부터 다시).
 * 브라우저 쪽 로그인 상태는 남기지 않는다 (세션은 서버 쿠키로).
 */
export function GoogleLogin({ next }: { next?: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [marketing, setMarketing] = useState(false);

  async function send(idToken: string, consents?: { terms: boolean; privacy: boolean; marketing: boolean }) {
    const result = await startServerSession(idToken, { next, consents });
    if (result.ok) {
      router.replace(result.redirectTo ?? "/create");
      router.refresh();
      return;
    }
    if (result.code === "consent_required") setToken(idToken);
    else {
      setToken(null);
      setError(result.message ?? "로그인하지 못했어요.");
    }
    setPending(false);
  }

  async function google() {
    setError(null);
    setPending(true);
    try {
      const auth = getClientAuth();
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      const idToken = await credential.user.getIdToken();
      await signOut(auth);
      await send(idToken);
    } catch (err) {
      const code = authErrorCode(err);
      console.warn("[login] 구글 로그인 실패", code);
      // 원장님이 구글 창을 닫은 것은 오류로 보이지 않는다
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") setError(authErrorMessage(code));
      setPending(false);
    }
  }

  async function agree() {
    if (!token) return;
    if (!terms || !privacy) return setError("필수 약관에 동의해 주세요.");
    setError(null);
    setPending(true);
    await send(token, { terms, privacy, marketing });
  }

  if (token)
    return (
      <div className="space-y-4">
        {error && <Notice tone="danger">{error}</Notice>}
        <p className="text-[15px] text-body">처음 오셨네요. 약관에 동의하면 바로 시작할 수 있어요.</p>
        <fieldset className="rounded-xl border border-line p-3">
          <legend className="sr-only">약관 동의</legend>
          <Checkbox
            id="consent-all"
            label={<b>모두 동의합니다</b>}
            checked={terms && privacy && marketing}
            onChange={(e) => {
              setTerms(e.target.checked);
              setPrivacy(e.target.checked);
              setMarketing(e.target.checked);
            }}
          />
          <div className="my-2 border-t border-line" />
          <Checkbox
            id="consent-terms"
            label={
              <>
                [필수] 이용약관 동의 <ConsentLink href="/terms">보기</ConsentLink>
              </>
            }
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
          />
          <Checkbox
            id="consent-privacy"
            label={
              <>
                [필수] 개인정보 수집·이용 동의 <ConsentLink href="/privacy">보기</ConsentLink>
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
        <Button type="button" block size="lg" loading={pending} onClick={() => void agree()}>
          동의하고 시작하기
        </Button>
      </div>
    );

  return (
    <div className="space-y-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <button
        type="button"
        onClick={() => void google()}
        disabled={pending}
        className="press flex h-12 w-full items-center justify-center gap-3 rounded-btn border border-line bg-white text-base font-medium text-ink hover:bg-subtle disabled:opacity-60"
      >
        <GoogleMark />
        {pending ? "로그인하는 중…" : "Google 계정으로 계속하기"}
      </button>
      <p className="text-center text-sm text-muted">처음이시면 이 버튼으로 바로 가입돼요.</p>
    </div>
  );
}

function ConsentLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm text-brand-700 underline underline-offset-2">
      {children}
    </a>
  );
}

/** 구글 로고 (구글 로그인 버튼 안내에 따른 4색 G) */
function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
