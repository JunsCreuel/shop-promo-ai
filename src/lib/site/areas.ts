/**
 * 사이트 화면을 누가 여는가 — 한 곳 (proxy.ts 도 읽으므로 다른 것을 import 하지 않는다).
 * public = 누구나 · trial = 로그인한 손님(무료 체험) · staff = 관리자만
 */
export type Area = "public" | "trial" | "staff";

/** 프랜차이즈 본사용 화면 · 입구 스위치. false 면 손님 화면에서 숨기고 /brand 는 관리자만 연다. */
export const HQ_OPEN = false;

/** 무료 체험 입구: 만들기 1 · 2단계는 로그인 없이 보고 "만들기"를 누를 때 로그인 (lib/auth/protectedPaths.ts) */
const PUBLIC_EXACT = new Set(["/create"]);
/** 손님이 로그인해서 여는 곳 (무료 체험 결과 · 마이페이지 · 가입 질문) */
const TRIAL_EXACT = new Set(["/create/welcome", "/designs", "/me", "/my-shop"]);
const TRIAL_PREFIX = ["/designs/"];
const STAFF_PREFIX = ["/admin", "/dashboard", "/app", "/create", "/designs/edit"];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export function areaOf(pathname: string): Area {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (PUBLIC_EXACT.has(path)) return "public";
  if (TRIAL_EXACT.has(path)) return "trial";
  if (under(path, "/designs/edit")) return "staff";
  if (TRIAL_PREFIX.some((p) => path.startsWith(p))) return "trial";
  if (STAFF_PREFIX.some((p) => under(path, p))) return "staff";
  return "public";
}

/** 이 사람이 그 화면을 열 수 있는가 (로그인 안 한 사람은 role 없음) */
export function mayOpen(area: Area, role?: string): boolean {
  if (area === "public") return true;
  if (area === "trial") return Boolean(role);
  return role === "manager";
}
