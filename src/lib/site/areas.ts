/**
 * 사이트 화면을 누가 여는가 — 한 곳 (proxy.ts 도 읽으므로 다른 것을 import 하지 않는다).
 *
 * 사업 방향 (관리 서비스) — 공개 화면에 본사 · 브랜드 소개(/brand)도 있음:
 * - 사이트 = 바깥 손님에게는 소개 · 상담 신청만. 만들기(/create 전부)와 가게 관리는 PROMO 담당자(관리자) 도구.
 *   이미 만든 디자인이 있는 손님은 로그인해서 내 디자인을 계속 본다.
 * - 사장님 쪽 = 스토어 앱(mobile/). 웹 /app 은 관리자 미리 보기만.
 *
 * public = 누구나 · trial = 로그인한 손님(내 디자인 · 마이페이지) · staff = 관리자만
 */
export type Area = "public" | "trial" | "staff";

/**
 * 프랜차이즈 본사용 화면 · 입구 스위치. false = 손님 화면에서 숨김 (머리줄 · 메뉴 링크 · 첫 화면 본사 띠 · 상담 신청서 본사 갈래,
 * /brand 는 관리자만 — 나머지는 첫 화면으로). 코드는 그대로 둔다.
 */
export const HQ_OPEN = false;

/** 손님이 스스로 만드는 길(무료 체험 · 입력창 · 이용 안내)을 여는 스위치. false = 만들기는 관리자만, 손님 화면에서 그 길과 안내를 숨김 */
export const MAKER_OPEN = false;

/**
 * 손님이 로그인해서 스스로 쓰는 길을 공개 화면에 보일지. false = 머리줄 · 메뉴의 "로그인"과 로그인 · 결제 · 다운로드 · 내 디자인 안내 글을 숨김.
 * 로그인 화면(/login)과 이미 만든 디자인은 그대로 열린다 (주소로 들어오는 관리자 · 예전 손님).
 */
export const SELF_OPEN = false;

/** 손님이 로그인해서 여는 곳 (내 디자인 · 마이페이지 · 가입 질문) */
const TRIAL_EXACT = new Set(["/create/welcome", "/designs", "/me", "/my-shop"]);
const TRIAL_PREFIX = ["/designs/"];
/** 관리자만 */
const STAFF_PREFIX = ["/admin", "/dashboard", "/app", "/create", "/designs/edit"];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export function areaOf(pathname: string): Area {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === "/create") return MAKER_OPEN ? "public" : "staff";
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
