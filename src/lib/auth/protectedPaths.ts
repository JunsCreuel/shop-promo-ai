/**
 * 로그인해야 여는 화면 (proxy.ts 의 빠른 1차 확인). proxy.ts 에서 쓰므로 다른 것을 import 하지 않는다.
 *
 * /create 딱 그 주소만 로그인 없이 연다 (2026-11-26 대표 승인 P-012 ③, P-013 ①): 만들기 1·2단계는 로그인 없이 보고,
 * "만들기"를 누를 때 로그인한다. /create/* 하위 화면(사진 포스터·메뉴판·쿠폰 등)과 분석·그림·사진 API 는 그대로 로그인 필요.
 */
const PROTECTED_PREFIXES = ["/dashboard", "/admin", "/create", "/banner", "/designs"];
const OPEN_EXACT = new Set(["/create"]);

export function needsLogin(pathname: string): boolean {
  if (OPEN_EXACT.has(pathname)) return false;
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
