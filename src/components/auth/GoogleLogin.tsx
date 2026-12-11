"use client";

import {
  GoogleAuthProvider,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { GOOGLE_AUTH_PARAMS, googleAuthMode } from "@/lib/firebase/authMode";

/** 구글 로그인 — 늘 계정 고르기 화면부터 (GOOGLE_AUTH_PARAMS) */
function googleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ ...GOOGLE_AUTH_PARAMS });
  return provider;
}
import { getClientAuth } from "@/lib/firebase/client";
import { authErrorCode, authErrorMessage } from "@/lib/auth/errors";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Notice } from "@/components/ui/Notice";
import { startServerSession } from "./sessionClient";
import { externalUrl, inAppOf, osOf, type InApp } from "./inAppBrowser";

const APP_NAME: Record<InApp, string> = {
  kakao: "카카오톡",
  instagram: "인스타그램",
  facebook: "페이스북",
  naver: "네이버 앱",
  line: "라인",
};
const noSubscribe = () => () => {};
/**
 * 한 탭 리디렉트로 구글에 다녀오는 중 (P-015): 떠나기 전에 적고, 돌아와 결과를 읽으면 지운다. 값 = "로그인 상태 유지" 고름(remember) 여부.
 * 탭 보관함이라 같은 탭에서만, 로그인 전에 적던 주문서(formDraft)도 같은 탭 보관함이라 그대로 남는다.
 */
const REDIRECT_KEY = "promo:login-redirect";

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
  // 로그인 상태 유지 (2026-11-25 대표 승인 P-011, 최대 14일). 기본은 꺼짐 — 공용 PC 에서 남지 않게
  const [remember, setRemember] = useState(false);
  // 앱 안 브라우저 감지는 화면(브라우저)에서만. 서버에서 사용자 에이전트로 알아보는 것은 운영(App Hosting)에서 안 된다 —
  // 2026-11-28 P-015 확인: 카톡 사용자 에이전트로 /login 을 받아도 서버가 받은 값으로는 카톡이 아니었음(캐시 아님). 그래서 되돌림.
  // 화면이 뜨기 전에 누른 것은 아무 일도 없고(재현 시험 5가지), 카톡은 첫 화면에서 바깥 브라우저로 넘긴다(KakaoOut).
  const inApp = useSyncExternalStore(
    noSubscribe,
    () => inAppOf(navigator.userAgent),
    () => null,
  );

  /** keep = "로그인 상태 유지" (리디렉트로 돌아온 직후엔 화면 상태가 아직 안 바뀌어 직접 넘긴다) */
  async function send(
    idToken: string,
    consents?: { terms: boolean; privacy: boolean; marketing: boolean },
    keep = remember,
  ) {
    const result = await startServerSession(idToken, { next, consents, remember: keep });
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

  // 한 탭 리디렉트에서 돌아옴: 결과(구글 토큰)를 읽어 지금과 같은 서버 세션 → (처음이면) 약관 동의로 (P-015)
  useEffect(() => {
    let flag: string | null = null;
    try {
      flag = sessionStorage.getItem(REDIRECT_KEY);
      sessionStorage.removeItem(REDIRECT_KEY);
    } catch {
      flag = null;
    }
    if (!flag) return;
    const keep = flag === "remember";
    let alive = true;
    void (async () => {
      await Promise.resolve();
      if (!alive) return;
      setRemember(keep);
      setPending(true);
      try {
        const auth = getClientAuth();
        const credential = await getRedirectResult(auth);
        if (!credential) return setPending(false);
        const idToken = await credential.user.getIdToken();
        await signOut(auth);
        await send(idToken, undefined, keep);
      } catch (err) {
        const code = authErrorCode(err);
        console.warn("[login] 구글 로그인(리디렉트) 실패", code);
        setError(authErrorMessage(code));
        setPending(false);
      }
    })();
    return () => {
      alive = false;
    };
    // 열 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function google() {
    setError(null);
    setPending(true);
    try {
      const auth = getClientAuth();
      // authDomain 이 우리 주소면(콘솔 3단계 뒤) 한 탭 리디렉트, 아니면 예전 팝업 (P-015 스위치 — lib/firebase/authMode.ts)
      if (
        googleAuthMode(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, window.location.host) ===
        "redirect"
      ) {
        try {
          sessionStorage.setItem(REDIRECT_KEY, remember ? "remember" : "1");
        } catch {
          // 막혀 있으면 돌아와서 "로그인 상태 유지"만 꺼진 채로
        }
        await signInWithRedirect(auth, googleProvider());
        return;
      }
      const credential = await signInWithPopup(auth, googleProvider());
      const idToken = await credential.user.getIdToken();
      await signOut(auth);
      await send(idToken);
    } catch (err) {
      const code = authErrorCode(err);
      console.warn("[login] 구글 로그인 실패", code);
      // 원장님이 구글 창을 닫은 것은 오류로 보이지 않는다
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request")
        setError(authErrorMessage(code));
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
                [필수] 개인정보 수집·이용 동의{" "}
                <ConsentLink href="/privacy#consent">보기</ConsentLink>
              </>
            }
            checked={privacy}
            onChange={(e) => setPrivacy(e.target.checked)}
          />
          <Checkbox
            id="consent-marketing"
            label={
              <>
                [선택] 마케팅 정보 수신 동의{" "}
                <ConsentLink href="/privacy#marketing">보기</ConsentLink>
              </>
            }
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
          />
        </fieldset>
        <Button type="button" block size="lg" loading={pending} onClick={() => void agree()}>
          동의하고 시작하기
        </Button>
      </div>
    );

  // 앱 안 브라우저면 구글이 로그인을 막는다 → 로그인 버튼 자리에 "다른 브라우저로 열기" (2026-11-25 P-010). 서버 그림·일반 브라우저는 그대로
  if (inApp) return <OpenOutside app={inApp} />;

  return (
    <div className="space-y-4">
      {error && <Notice tone="danger">{error}</Notice>}
      <button
        type="button"
        onClick={() => void google()}
        disabled={pending}
        className="press flex h-12 w-full items-center justify-center gap-3 rounded-btn border border-line bg-white text-base font-semibold text-ink hover:bg-subtle disabled:opacity-60"
      >
        <GoogleMark />
        {pending ? "로그인하는 중…" : "Google 계정으로 계속하기"}
      </button>
      <Checkbox
        id="remember-login"
        label="로그인 상태 유지"
        checked={remember}
        onChange={(e) => setRemember(e.target.checked)}
      />
    </div>
  );
}

/** 앱 안 브라우저: 바깥 브라우저로 여는 버튼, 방법이 없으면(아이폰 인스타·페이스북·네이버) 주소 복사 */
function OpenOutside({ app }: { app: InApp }) {
  const [copied, setCopied] = useState(false);
  // 서버 그림에는 주소가 없어 null → 화면 스크립트가 뜨면 바로 바깥 브라우저 주소 (서버와 첫 그림이 같아야 해서 useSyncExternalStore)
  const href = useSyncExternalStore(
    noSubscribe,
    () => externalUrl(app, osOf(navigator.userAgent), window.location.href),
    () => null,
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      window.prompt("주소", window.location.href);
    }
  }
  const btn =
    "press flex h-12 w-full items-center justify-center rounded-btn bg-brand-700 text-base font-semibold text-white hover:bg-brand-800";
  return (
    <div className="space-y-3">
      {href ? (
        <a href={href} className={btn}>
          다른 브라우저로 열기
        </a>
      ) : (
        <button type="button" onClick={() => void copy()} className={btn}>
          {copied ? "주소를 복사했어요" : "주소 복사하기"}
        </button>
      )}
      <p className="break-keep text-center text-sm text-muted">
        {href
          ? `${APP_NAME[app]} 안에서는 구글 로그인이 막혀 있어요.`
          : `${APP_NAME[app]} 안에서는 구글 로그인이 막혀 있어요. 복사한 주소를 사파리에서 열어 주세요.`}
      </p>
    </div>
  );
}

function ConsentLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-sm text-brand-700 underline underline-offset-2"
    >
      {children}
    </a>
  );
}

/** 구글 로고 (구글 로그인 버튼 안내에 따른 4색 G) */
function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}
