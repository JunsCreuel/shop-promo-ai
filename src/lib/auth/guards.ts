import "server-only";
import { redirect } from "next/navigation";
import { getShop, getShopByOwnerUid } from "@/lib/db/shops";
import { HttpError } from "@/lib/http";
import type { SessionUser, Shop, UserRole } from "@/lib/types";
import { LOGIN_PATH } from "./constants";
import { canAccessShop, canEditShop } from "./roles";
import { getSessionUser } from "./session";

/**
 * 권한 확인 도우미 (서버 전용).
 *
 * - 화면(page, layout)용: requireUser / requireOwner / requireManager → 실패하면 다른 화면으로 보낸다(redirect).
 * - API(route.ts)용: requireApiUser → 실패하면 HttpError(401/403) 를 던진다. handleRouteError 로 응답.
 * - 가게 권한
 *   - assertCanAccessShop(user, shopId): 가게 주인 또는 매니저 (보기, 관리자 화면 API, AI API)
 *   - assertCanEditShop(user, shopId): 가게 주인 또는 프리미엄 가게의 매니저 (대시보드 편집 API)
 *   아니면 HttpError(403/404).
 *
 * 화면에서 버튼을 숨기는 것만으로는 부족하다. API 마다 꼭 서버에서 다시 확인한다.
 */

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(LOGIN_PATH);
  return user;
}

export async function requireOwner(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/admin");
  return user;
}

export async function requireManager(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "manager") redirect("/dashboard");
  return user;
}

/** API 용: 로그인(그리고 역할) 확인. */
export async function requireApiUser(role?: UserRole): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
  if (role && user.role !== role) throw new HttpError(403, "forbidden", "이 기능을 쓸 권한이 없어요.");
  return user;
}

/** 이 사람이 이 가게를 다룰 수 있는지 확인하고, 가게 문서를 돌려준다. */
export async function assertCanAccessShop(user: SessionUser, shopId: string): Promise<Shop> {
  const shop = await getShop(shopId);
  if (!shop) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
  if (!canAccessShop(user, shop)) throw new HttpError(403, "forbidden", "이 가게를 다룰 권한이 없어요.");
  return shop;
}

/**
 * 대시보드 편집 API(가게 정보·문구·배너·글 저장)용: 가게를 고칠 수 있는지 확인하고 가게 문서를 돌려준다.
 * 매니저는 "대신 수정하기"가 되는 요금제(프리미엄) 가게만 고칠 수 있다.
 */
export async function assertCanEditShop(user: SessionUser, shopId: string): Promise<Shop> {
  const shop = await assertCanAccessShop(user, shopId);
  if (!canEditShop(user, shop)) {
    throw new HttpError(403, "plan_not_allowed", "매니저의 대신 수정은 프리미엄 가게에서만 할 수 있어요.");
  }
  return shop;
}

/** 원장님의 가게 (없으면 null). */
export async function getOwnerShop(user: SessionUser): Promise<Shop | null> {
  return getShopByOwnerUid(user.uid);
}
