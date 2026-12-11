/**
 * 구글 로그인 처리 화면 프록시 규칙 (P-015, 2026-11-28 팀장 결정) — next.config.ts 와 시험이 같이 쓴다.
 * 다른 것을 import 하지 않는다 (csp.ts · authMode.ts 처럼): 시험이 next.config 를 import 하면 App Hosting 빌드가 깨졌다
 * (빌드 때 next.config 를 자기 것으로 바꿔 끼워 next build 타입 검사에서 TS1192, 2026-11-28 빌드 009~011).
 *
 * ① /__/auth/* → <프로젝트>.firebaseapp.com/__/auth/* 투명 프록시 (302 아님, Firebase 문서 redirect-best-practices Option 3)
 * ② 모든 응답의 X-Frame-Options: DENY 뒤에 /__/auth/* 만 SAMEORIGIN 으로 덮는다 (SDK 가 우리 화면에 /__/auth/iframe 을 넣어 씀)
 */
export type HeaderRule = { source: string; headers: { key: string; value: string }[] };
export type RewriteRule = { source: string; destination: string };

export const AUTH_PROXY_SOURCE = "/__/auth/:path*";

/** /__/auth 프록시 목적지. 프로젝트 id 가 이상하면 null (프록시 없음) */
export function authProxyDestination(projectId: string | undefined | null): string | null {
  const id = (projectId ?? "").trim();
  return /^[a-z0-9][a-z0-9-]{3,38}[a-z0-9]$/.test(id)
    ? `https://${id}.firebaseapp.com/__/auth/:path*`
    : null;
}

/** next.config rewrites: 목적지를 만들 수 있을 때만 한 줄 */
export function authProxyRewrites(projectId: string | undefined | null): RewriteRule[] {
  const destination = authProxyDestination(projectId);
  return destination ? [{ source: AUTH_PROXY_SOURCE, destination }] : [];
}

/** next.config headers: 다른 규칙 뒤에 /__/auth 의 SAMEORIGIN 을 붙인다 (뒤에 와야 모든 응답의 DENY 를 덮음) */
export function withAuthProxyHeaders(rules: HeaderRule[]): HeaderRule[] {
  return [
    ...rules,
    { source: AUTH_PROXY_SOURCE, headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] },
  ];
}
