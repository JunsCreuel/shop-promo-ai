/**
 * 로그인해야 여는 화면 (proxy.ts 의 빠른 1차 확인). proxy.ts 에서 쓰므로 다른 것을 import 하지 않는다.
 *
 * 만들기(/create 전부)는 관리자 도구라 로그인 필요. 관리자인지는 화면 묶음의 layout 이 다시 본다 (lib/site/gate.ts).
 */
const PROTECTED_PREFIXES = ["/dashboard", "/admin", "/create", "/designs"];

export function needsLogin(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
