/**
 * 구글 로그인 방식 (P-015, 2026-11-28 팀장 결정). proxy.ts · next.config.ts 에서도 쓰므로 다른 것을 import 하지 않는다.
 *
 * 팝업은 구글 단계가 처음 연 창 밖(새 창·탭·앱)에서 끝나면 Firebase 처리 화면이 시작 기록 없이 열려 "missing initial state"로 끊긴다
 * (대표 실기: 아이폰 카톡 → 사파리, PC Claude 앱 안 브라우저에서 팝업이 세 개로 갈라짐). → 한 탭 안에서 끝나는 리디렉트 하나로.
 * 리디렉트는 처리 화면(/__/auth/*)이 우리 주소에 있어야 저장 공간이 나뉘지 않는다 (Firebase 문서 redirect-best-practices Option 3:
 * 우리 주소 /__/auth/* → <프로젝트>.firebaseapp.com/__/auth/* 투명 프록시 + authDomain = 우리 주소).
 * 스위치: authDomain 이 지금 사이트 주소일 때만 리디렉트. 콘솔에서 authDomain 을 바꾸기 전에는 예전 팝업 그대로.
 */
export type GoogleAuthMode = "redirect" | "popup";

export function googleAuthMode(authDomain: string | undefined | null, host: string): GoogleAuthMode {
  const a = (authDomain ?? "").trim().toLowerCase();
  return a && a === host.trim().toLowerCase() ? "redirect" : "popup";
}

/** /__/auth 프록시 목적지 (next.config rewrites). 프로젝트 id 가 이상하면 null (프록시 없음) */
export function authProxyDestination(projectId: string | undefined | null): string | null {
  const id = (projectId ?? "").trim();
  return /^[a-z0-9][a-z0-9-]{3,38}[a-z0-9]$/.test(id) ? `https://${id}.firebaseapp.com/__/auth/:path*` : null;
}
