/**
 * 사이트 화면을 누가 여는가 — 한 곳 (proxy.ts 도 읽으므로 다른 것을 import 하지 않는다).
 *
 * 사업 방향 (관리 서비스) — 공개 화면에 본사 · 브랜드 소개(/brand)도 있음:
 * - 사이트 = 바깥 손님에게는 관리 서비스 소개 · 상담 신청 · 무료 체험(만들기 한 번)만.
 *   그 밖의 만들기(카드뉴스 · 블로그 · 메뉴판 · 쿠폰 · 사진 포스터 · 예전 대시보드)와 가게 관리는 PROMO 담당자(관리자) 도구.
 * - 사장님 쪽 = 스토어 앱(mobile/). 웹 /app 은 관리자 미리 보기만.
 *
 * public = 누구나 · trial = 로그인한 손님(무료 체험) · staff = 관리자만
 */
export type Area = "public" | "trial" | "staff";

/**
 * 프랜차이즈 본사용 화면 · 입구 스위치. false = 손님 화면에서 숨김 (머리줄 · 메뉴 링크 · 첫 화면 본사 띠 · 상담 신청서 본사 갈래,
 * /brand 는 관리자만 — 나머지는 첫 화면으로). 코드는 그대로 둔다.
 */
export const HQ_OPEN = false;

/** 무료 체험 입구: 만들기 1 · 2단계는 로그인 없이 보고 "만들기"를 누를 때 로그인 (lib/auth/protectedPaths.ts) */
const PUBLIC_EXACT = new Set(["/create"]);
/** 손님이 로그인해서 여는 곳 (무료 체험 결과 · 마이페이지 · 가입 질문) */
const TRIAL_EXACT = new Set(["/create/welcome", "/designs", "/me", "/my-shop"]);
const TRIAL_PREFIX = ["/designs/"];
/** 관리자만 */
const STAFF_PREFIX = ["/admin", "/dashboard", "/banner", "/app", "/create", "/designs/edit", "/dev-"];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix.endsWith("-") ? prefix : `${prefix}/`);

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
