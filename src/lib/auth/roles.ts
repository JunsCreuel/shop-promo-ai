import { canManagerEditPlan } from "@/config/plans";
import type { Shop, SessionUser, UserRole } from "@/lib/types";

/**
 * 역할·권한 규칙 (순수 함수, 테스트 쉬움).
 */

/** MANAGER_EMAILS="a@x.com, B@y.com" → ["a@x.com", "b@y.com"] */
export function parseManagerEmails(raw: string): string[] {
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 0);
}

/**
 * 처음 로그인할 때(users 문서를 만들 때) 정하는 역할.
 * MANAGER_EMAILS 에 있고 **이메일 인증이 끝난(emailVerified) 주소**일 때만 manager, 아니면 owner.
 *
 * 왜 인증까지 보나: 이메일·비밀번호 가입은 주소의 주인인지 확인하지 않는다.
 * 인증을 안 보면, 진짜 매니저보다 먼저 그 주소로 가입한 사람이 매니저 권한(모든 가게)을 갖게 된다.
 */
export function roleForEmail(
  email: string | null | undefined,
  managerEmails: string[],
  emailVerified: boolean,
): UserRole {
  if (!email || emailVerified !== true) return "owner";
  return managerEmails.includes(email.trim().toLowerCase()) ? "manager" : "owner";
}

/** 이 사람이 이 가게를 다룰 수 있는지: 가게 주인이거나, 매니저면 어느 가게든 (보기·관리자 기능) */
export function canAccessShop(user: Pick<SessionUser, "uid" | "role">, shop: Pick<Shop, "ownerUid">): boolean {
  if (user.role === "manager") return true;
  return shop.ownerUid === user.uid;
}

/**
 * 대시보드 편집 화면에서 이 가게를 고칠 수 있는지.
 * - 원장님: 자기 가게
 * - 매니저: "대신 수정하기"가 되는 요금제(프리미엄)의 가게만 (mvp-spec 요금제 표 "매니저가 대신 수정")
 */
export function canEditShop(
  user: Pick<SessionUser, "uid" | "role">,
  shop: Pick<Shop, "ownerUid" | "plan">,
): boolean {
  if (user.role === "manager") return canManagerEditPlan(shop.plan);
  return shop.ownerUid === user.uid;
}

/** 로그인 뒤 처음 갈 곳 */
export function homePathFor(role: UserRole, hasShop: boolean): string {
  if (role === "manager") return "/admin";
  return hasShop ? "/dashboard" : "/dashboard/shop";
}

/** safeNextPath 가 주소를 풀어 볼 때 쓰는 가짜 기준 주소 (실제로 접속하지 않음) */
const INTERNAL_ORIGIN = "http://internal.invalid";

/** 제어 문자(탭·줄바꿈 등), 공백, 역슬래시 — 브라우저가 지우거나 "/" 로 바꿔 읽어서 다른 사이트로 새는 글자들 */
const UNSAFE_PATH_CHARS = /[\u0000-\u001F\u007F\\\s]/;

/** 로그인 뒤 돌아가면 안 되는 곳 (다시 로그인 화면으로 돌거나 API 로 가는 것 방지) */
const BLOCKED_NEXT_PREFIXES = ["/login", "/signup", "/api"];

/**
 * 로그인 후 돌아갈 주소(?next=)가 안전한지. 우리 사이트 안의 경로만 허용한다.
 * (다른 사이트로 보내는 피싱 링크 방지)
 *
 * 브라우저는 주소 안의 탭·줄바꿈을 지우고 역슬래시를 "/" 로 읽는다.
 * 그래서 "/\t/evil.com" 은 "//evil.com"(다른 사이트)이 된다. 이런 글자가 있으면 바로 거절하고,
 * 실제 URL 해석기로 한 번 풀어 본 뒤 우리 사이트 안인지 다시 확인한다.
 * 돌려주는 값은 풀어 본 결과(경로 + ?검색어 + #위치)라서, 브라우저가 읽는 것과 같다.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || UNSAFE_PATH_CHARS.test(next)) return null;

  let url: URL;
  try {
    url = new URL(next, INTERNAL_ORIGIN);
  } catch {
    return null;
  }
  if (url.origin !== INTERNAL_ORIGIN) return null;

  const path = url.pathname;
  // "/.//evil.com" 처럼 풀고 나면 "//" 로 시작하는 경우도 막는다
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (BLOCKED_NEXT_PREFIXES.some((prefix) => path.startsWith(prefix))) return null;

  return `${path}${url.search}${url.hash}`;
}

/** AI 호출·생성 기록의 triggeredBy 값 (사람이 누른 경우) */
export function triggeredByOf(user: Pick<SessionUser, "role">): "owner" | "manager" {
  return user.role;
}
