/**
 * 다른 사이트에서 몰래 보낸 요청(CSRF) 막기 — proxy.ts 에서 쓰는 순수 함수.
 * (다른 것을 import 하지 않는다. proxy 는 가볍게 유지)
 *
 * 규칙: /api/* 에 GET·HEAD·OPTIONS 가 아닌 요청이 오면 Origin(없으면 Referer)이 우리 주소여야 한다.
 * 예외: /api/cron/* (CRON_SECRET 로 따로 확인), 결제사(PG)가 서버에서 부르는 주소.
 * 두 헤더가 모두 없는 요청(서버끼리 부르는 요청)은 여기서는 통과시키고, 각 API 가 로그인·비밀값으로 확인한다.
 * (브라우저는 POST 등에 언제나 Origin 을 붙이므로, 다른 사이트의 브라우저 요청은 여기서 걸린다.)
 */

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Origin 확인을 하지 않는 경로 (자체 비밀값·서명으로 확인하는 곳) */
export const CSRF_EXEMPT_PREFIXES = ["/api/cron/", "/api/billing/webhook", "/api/payments/webhook"];

export function isCsrfExempt(pathname: string): boolean {
  return CSRF_EXEMPT_PREFIXES.some(
    (prefix) => pathname === prefix.replace(/\/$/, "") || pathname.startsWith(prefix),
  );
}

function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

export interface OriginCheckInput {
  method: string;
  pathname: string;
  origin: string | null;
  referer: string | null;
  /** 요청이 들어온 Host (x-forwarded-host 포함) */
  requestHosts: string[];
  /** APP_URL */
  appUrl: string | null;
  /** 브라우저가 붙이는 Sec-Fetch-Site (cross-site / same-site / same-origin / none) */
  secFetchSite?: string | null;
}

/** true = 통과, false = 403 으로 거절 */
export function isAllowedApiRequest(input: OriginCheckInput): boolean {
  if (!input.pathname.startsWith("/api/")) return true;
  if (SAFE_METHODS.has(input.method.toUpperCase())) return true;
  if (isCsrfExempt(input.pathname)) return true;
  if (input.secFetchSite === "cross-site" || input.secFetchSite === "same-site") return false;

  const allowed = new Set(input.requestHosts.map((h) => h.toLowerCase()).filter(Boolean));
  const appHost = hostOf(input.appUrl);
  if (appHost) allowed.add(appHost);

  if (input.origin !== null) {
    const originHost = hostOf(input.origin); // "null" 같은 값이면 null → 거절
    return originHost !== null && allowed.has(originHost);
  }
  if (input.referer !== null) {
    const refererHost = hostOf(input.referer);
    return refererHost !== null && allowed.has(refererHost);
  }
  return true;
}
