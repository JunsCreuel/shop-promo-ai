import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_PATH, SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { needsLogin } from "@/lib/auth/protectedPaths";
import { buildCsp, isPrerenderedPath } from "@/lib/security/csp";
import { isAllowedApiRequest } from "@/lib/security/origin";

/**
 * Proxy (Next.js 16 에서 middleware 의 새 이름). 모든 요청이 화면·API 에 닿기 전에 여기를 지난다.
 *
 * 1. /api/* : 다른 사이트에서 몰래 보낸 요청(CSRF)을 막는다.
 *    GET·HEAD·OPTIONS 가 아니면 Origin(없으면 Referer)이 우리 주소여야 한다.
 *    예외: /api/cron/* (CRON_SECRET 로 확인), 결제사가 서버에서 부르는 주소 (lib/security/origin.ts)
 * 2. /dashboard/**, /admin/**, /create/**(/create 딱 그 주소는 빼고), /designs/** : 세션 쿠키가 "있는지"만 보고,
 *    없으면 로그인 화면으로 보낸다 (빠른 1차 확인, 목록 = lib/auth/protectedPaths.ts).
 *    쿠키가 진짜인지, 권한이 있는지는 서버 화면·API 에서 다시 확인한다 (lib/auth/guards.ts).
 * 3. 화면 : Content-Security-Policy 를 붙인다. 요청마다 그리는 화면은 nonce 방식 (lib/security/csp.ts).
 *    나머지 보안 헤더(HSTS, nosniff 등)는 next.config.ts 의 headers() 가 모든 응답에 붙인다.
 *
 * 여기서는 Firestore 등 무거운 것을 부르지 않는다 (모든 요청이 지나가므로 가볍게).
 */

function requestHosts(request: NextRequest): string[] {
  return ["host", "x-forwarded-host"]
    .map((name) => request.headers.get(name)?.split(",")[0]?.trim() ?? "")
    .filter((h) => h.length > 0);
}

function forbiddenApiResponse() {
  const message = "다른 사이트에서 보낸 요청은 받을 수 없어요.";
  // 일반 API(code)와 AI API(reason) 화면이 모두 읽을 수 있게 두 이름을 같이 넣는다
  return NextResponse.json(
    { ok: false, code: "forbidden", reason: "forbidden", message, remaining: null },
    { status: 403 },
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. API: 같은 사이트에서 온 요청인지
  if (pathname.startsWith("/api/")) {
    const allowed = isAllowedApiRequest({
      method: request.method,
      pathname,
      origin: request.headers.get("origin"),
      referer: request.headers.get("referer"),
      secFetchSite: request.headers.get("sec-fetch-site"),
      requestHosts: requestHosts(request),
      appUrl: process.env.APP_URL ?? null,
    });
    return allowed ? NextResponse.next() : forbiddenApiResponse();
  }

  // 2. 로그인이 필요한 화면
  if (needsLogin(pathname) && !request.cookies.has(SESSION_COOKIE_NAME)) {
    const loginUrl = new URL(LOGIN_PATH, request.url);
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  // 3. 화면 CSP
  const isDev = process.env.NODE_ENV === "development";
  const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "true";

  if (isPrerenderedPath(pathname)) {
    const response = NextResponse.next();
    response.headers.set("Content-Security-Policy", buildCsp({ nonce: null, isDev, useEmulators }));
    return response;
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp({ nonce, isDev, useEmulators });
  // Next.js 는 요청 헤더의 CSP 에서 nonce 를 읽어 자기 스크립트에 붙인다
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // 화면 묶음 layout 이 "누가 여는 화면인지"(lib/site/areas.ts) 볼 수 있게 주소를 넘긴다 (바깥에서 온 같은 이름 헤더는 덮어씀)
  requestHeaders.set("x-pathname", pathname);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    // API 는 언제나 (CSRF 확인)
    "/api/:path*",
    // 정적 파일(_next/static, 이미지 최적화, 파비콘, 확장자가 있는 파일)과 구글 로그인 처리 화면(/__/auth, Firebase 것을 그대로 프록시 —
    // 우리 CSP 를 덮어쓰면 그 화면의 nonce="firebase-auth-helper" 스크립트가 막힘, P-015)은 건너뛴다
    "/((?!__/|_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|avif|ico|woff|woff2|otf|ttf|css|js|map|txt|xml)$).*)",
  ],
};
