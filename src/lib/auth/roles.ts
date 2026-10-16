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

/** 가입할 때 정하는 역할: MANAGER_EMAILS 에 있으면 manager, 아니면 owner */
export function roleForEmail(email: string | null | undefined, managerEmails: string[]): UserRole {
  if (!email) return "owner";
  return managerEmails.includes(email.trim().toLowerCase()) ? "manager" : "owner";
}

/** 이 사람이 이 가게를 다룰 수 있는지: 가게 주인이거나, 매니저면 어느 가게든 */
export function canAccessShop(user: Pick<SessionUser, "uid" | "role">, shop: Pick<Shop, "ownerUid">): boolean {
  if (user.role === "manager") return true;
  return shop.ownerUid === user.uid;
}

/** 로그인 뒤 처음 갈 곳 */
export function homePathFor(role: UserRole, hasShop: boolean): string {
  if (role === "manager") return "/admin";
  return hasShop ? "/dashboard" : "/dashboard/shop";
}

/**
 * 로그인 후 돌아갈 주소(?next=)가 안전한지. 우리 사이트 안의 경로만 허용한다.
 * (다른 사이트로 보내는 피싱 링크 방지)
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (next.startsWith("/login") || next.startsWith("/signup") || next.startsWith("/api")) return null;
  return next;
}

/** AI 호출·생성 기록의 triggeredBy 값 (사람이 누른 경우) */
export function triggeredByOf(user: Pick<SessionUser, "role">): "owner" | "manager" {
  return user.role;
}
