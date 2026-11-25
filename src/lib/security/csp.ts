/**
 * 보안 헤더 만들기 (순수 함수 — proxy.ts 와 next.config.ts 가 쓴다. 다른 것을 import 하지 않는다).
 *
 * Content-Security-Policy(CSP): 이 사이트에서 실행될 수 있는 스크립트·연결할 수 있는 주소를 정한다.
 * - 로그인한 화면(요청마다 그리는 화면): nonce 방식. 서버가 붙인 스크립트만 실행된다.
 * - 미리 그려 두는 화면(소개 /, 약관, 손님용 가게 페이지 /s/...): nonce 를 넣을 수 없어서
 *   'self' 'unsafe-inline' 방식 (외부 스크립트·eval 은 여전히 막힘).
 */

export interface CspOptions {
  /** 요청마다 새로 만든 값. 없으면 미리 그려 두는 화면용 정책 */
  nonce?: string | null;
  /** 개발 중(next dev)인지. React 디버깅에 eval 이 필요해서 개발 때만 'unsafe-eval' */
  isDev: boolean;
  /** 에뮬레이터(127.0.0.1)에 붙는지 */
  useEmulators: boolean;
}

/**
 * 결제를 열었는지 (2026-11-19 사용자 "기술 스택을 알지 못하게": 쓰지 않는 결제 업체 주소가 보안 헤더에 보여 단서가 됐음).
 * 결제는 전체 렌더가 손님 흐름에 들어간 뒤 연다(P-023) — 그때 true 로 바꾸면 아래 토스 주소가 다시 들어간다.
 */
export const PAYMENTS_OPEN = false;
/** 토스페이먼츠 결제창(SDK)이 쓰는 주소 */
const TOSS_ORIGINS = ["https://js.tosspayments.com", "https://*.tosspayments.com"];
/** 토스 결제창이 쓰는 그림·글꼴·스타일 주소 */
const TOSS_STATIC_ORIGINS = ["https://static.toss.im"];
/** Firebase Authentication(브라우저 로그인)이 부르는 주소 */
const FIREBASE_AUTH_ORIGINS = [
  "https://identitytoolkit.googleapis.com",
  "https://securetoken.googleapis.com",
  "https://*.firebaseapp.com",
];
/** 구글 로그인 창(signInWithPopup)이 불러오는 스크립트·창 주소 */
const GOOGLE_SIGNIN_ORIGINS = ["https://apis.google.com"];
/** 가게 사진 주소 */
const IMAGE_ORIGINS = ["https://firebasestorage.googleapis.com", "https://storage.googleapis.com"];
/** 로컬 에뮬레이터 주소 (개발 때만) */
const EMULATOR_ORIGINS = ["http://127.0.0.1:9099", "http://localhost:9099", "http://127.0.0.1:9199", "http://localhost:9199"];

export function buildCsp({ nonce, isDev, useEmulators, payments = PAYMENTS_OPEN }: CspOptions & { payments?: boolean }): string {
  const emulator = useEmulators ? EMULATOR_ORIGINS : [];
  const TOSS = payments ? TOSS_ORIGINS : [];
  const TOSS_STATIC = payments ? TOSS_STATIC_ORIGINS : [];
  const scriptSrc = nonce
    ? ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...TOSS, ...GOOGLE_SIGNIN_ORIGINS]
    : ["'self'", "'unsafe-inline'", ...TOSS, ...GOOGLE_SIGNIN_ORIGINS];
  if (isDev) scriptSrc.push("'unsafe-eval'");

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": scriptSrc,
    // Next.js·화면 부품이 style 속성을 쓰므로 스타일은 inline 을 허용한다 (스크립트보다 위험이 작음).
    "style-src": ["'self'", "'unsafe-inline'", ...TOSS_STATIC],
    "img-src": ["'self'", "data:", "blob:", ...IMAGE_ORIGINS, ...TOSS_STATIC, ...emulator],
    "font-src": ["'self'", "data:", ...TOSS_STATIC],
    // data:·blob: = 화면이 이미 가진 그림을 fetch 로 파일로 바꿀 때 (P-005 2026-11-25: 블로그 사진·메뉴판 등 다운로드가 막혔다). 밖으로 나가는 주소는 늘지 않는다
    "connect-src": ["'self'", "data:", "blob:", ...FIREBASE_AUTH_ORIGINS, ...TOSS, ...emulator, ...(isDev ? ["ws:", "wss:"] : [])],
    "frame-src": ["'self'", ...TOSS, "https://*.firebaseapp.com", ...GOOGLE_SIGNIN_ORIGINS],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'", ...TOSS],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  if (!isDev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

/** API 응답용 CSP: 어떤 것도 불러오지 않고, 다른 사이트 안에 넣을 수 없다. */
export const API_CSP = "default-src 'none'; frame-ancestors 'none'";

/** 모든 응답에 붙이는 보안 헤더 (next.config.ts 의 headers()) */
export function staticSecurityHeaders(isProduction: boolean): Array<{ key: string; value: string }> {
  const headers = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Permissions-Policy",
      value: `camera=(), microphone=(), geolocation=(), payment=${PAYMENTS_OPEN ? '(self "https://js.tosspayments.com")' : "()"}, usb=(), interest-cohort=()`,
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
  ];
  if (isProduction) {
    // HTTPS 로만 접속하게 한다 (2년). 도메인을 정한 뒤 preload 등록을 검토한다.
    headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
  }
  return headers;
}

/**
 * 미리 그려 두는(static/ISR) 화면인지. 이런 화면은 nonce 를 넣을 수 없다.
 * 새 공개 화면을 추가하면 여기에 더한다.
 */
export function isPrerenderedPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/pricing" ||
    pathname === "/help" ||
    pathname.startsWith("/help/") ||
    pathname.startsWith("/s/") ||
    pathname === "/_not-found"
  );
}
