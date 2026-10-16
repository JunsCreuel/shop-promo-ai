import { NextResponse } from "next/server";
import { assertCanAccessShop, requireApiUser } from "@/lib/auth/guards";
import { defaultBillingDeps } from "@/lib/billing/deps";
import { manualActivate } from "@/lib/billing/manual";
import { manualActivateRequestSchema } from "@/lib/billing/schemas";
import { handleRouteError, readJson } from "@/lib/http";

/**
 * POST /api/billing/manual-activate — 매니저가 구독을 수동으로 켠다 (계좌이체 확인 등). 매니저만.
 * 본문: { shopId, plan: "lite" | "standard" | "premium", periodEnd: "YYYY-MM-DD"(이용 마지막 날, 한국 날짜), note?: 200자 }
 * 응답: { ok, message, subscription: { plan, status, provider, currentPeriodEnd } }
 * 관리자 화면(모듈 G)의 가게 상세에서 부른다.
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request, manualActivateRequestSchema);
    const user = await requireApiUser("manager");
    const shop = await assertCanAccessShop(user, body.shopId);
    const now = defaultBillingDeps().now();
    const result = await manualActivate(user, shop, { plan: body.plan, periodEnd: body.periodEnd, note: body.note }, now);
    const { plan, status, provider, currentPeriodEnd } = result.subscription;
    return NextResponse.json({ ok: true, message: result.message, subscription: { plan, status, provider, currentPeriodEnd } });
  } catch (err) {
    return handleRouteError(err);
  }
}
