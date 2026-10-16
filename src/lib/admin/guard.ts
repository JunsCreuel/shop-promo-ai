import "server-only";
import { notFound } from "next/navigation";
import { canUseFeature, PLANS } from "@/config/plans";
import { assertCanAccessShop, requireApiUser, requireManager } from "@/lib/auth/guards";
import { HttpError } from "@/lib/http";
import type { SessionUser, Shop } from "@/lib/types";
import { isRealYearMonth } from "./dates";
import { DOC_ID_PATTERN } from "./schemas";

/**
 * 매니저 화면·API 권한 확인 (서버 전용).
 *
 * 순서 (docs/ARCHITECTURE.md 5장 "화면 ↔ API 약속"):
 *   1. 매니저로 로그인했는지 (API: requireApiUser("manager") → 401/403, 화면: requireManager() → redirect)
 *   2. 주소의 가게 id 모양 확인 (슬래시 같은 경로 문자 막기)
 *   3. assertCanAccessShop(user, shopId) → 가게 문서
 *   4. (기능이면) 요금제 확인 — 방문 기록·월간 계획은 프리미엄만
 */

/** API 용: 매니저 + 가게. 실패하면 HttpError. */
export async function requireAdminApiShop(rawShopId: string): Promise<{ user: SessionUser; shop: Shop }> {
  const user = await requireApiUser("manager");
  const shopId = parseIdOr404(rawShopId);
  const shop = await assertCanAccessShop(user, shopId);
  return { user, shop };
}

/** 화면 용: 매니저 + 가게. 매니저가 아니면 /dashboard 로, 가게가 없으면 404 화면. */
export async function requireAdminPageShop(rawShopId: string): Promise<{ user: SessionUser; shop: Shop }> {
  const user = await requireManager();
  if (!DOC_ID_PATTERN.test(rawShopId)) notFound();
  try {
    const shop = await assertCanAccessShop(user, rawShopId);
    return { user, shop };
  } catch (err) {
    if (err instanceof HttpError) notFound();
    throw err;
  }
}

/** 주소에 들어온 id 확인. 모양이 틀리면 없는 것으로 본다(404). */
export function parseIdOr404(raw: string, notFoundMessage = "가게를 찾을 수 없어요."): string {
  if (!DOC_ID_PATTERN.test(raw)) throw new HttpError(404, "not_found", notFoundMessage);
  return raw;
}

/** 주소에 들어온 연월("2026-11") 확인 */
export function parseYearMonthOr404(raw: string): string {
  if (!isRealYearMonth(raw)) throw new HttpError(404, "not_found", "그 달의 기록을 찾을 수 없어요.");
  return raw;
}

/** 방문 기록은 매니저 방문이 들어 있는 요금제(프리미엄)에서만 남긴다 (mvp-spec "방문 점검"). */
export function canKeepVisits(shop: Pick<Shop, "plan">): boolean {
  return PLANS[shop.plan].includesManagerVisit;
}

export function assertCanKeepVisits(shop: Pick<Shop, "plan">): void {
  if (!canKeepVisits(shop)) {
    throw new HttpError(403, "plan_not_allowed", "방문 기록은 프리미엄 가게에서만 남길 수 있어요.");
  }
}

/** 월간 계획(P7)·리포트(P8)는 매니저가 쓸 수 있는 요금제(프리미엄)에서만. */
export function canUseMonthly(shop: Pick<Shop, "plan">): boolean {
  return canUseFeature(shop.plan, "P7", "manager") && canUseFeature(shop.plan, "P8", "manager");
}

export function assertCanUseMonthly(shop: Pick<Shop, "plan">, feature: "P7" | "P8" | "both" = "both"): void {
  const ok = feature === "both" ? canUseMonthly(shop) : canUseFeature(shop.plan, feature, "manager");
  if (!ok) {
    throw new HttpError(403, "plan_not_allowed", "월간 계획·리포트는 프리미엄 가게에서만 쓸 수 있어요.");
  }
}
