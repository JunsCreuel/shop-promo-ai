import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { assertBillingOwner } from "@/lib/billing/access";
import { cancelSubscription } from "@/lib/billing/actions";
import { defaultBillingDeps } from "@/lib/billing/deps";
import { shopOnlyRequestSchema } from "@/lib/billing/schemas";
import { handleRouteError, readJson } from "@/lib/http";

/**
 * POST /api/billing/cancel — 해지 (다음 결제일까지는 이용, 그 뒤로 결제 안 함). 원장님 본인만.
 * 본문: { shopId }
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request, shopOnlyRequestSchema);
    const user = await requireApiUser();
    const shop = await assertBillingOwner(user, body.shopId);
    const result = await cancelSubscription(user, shop, defaultBillingDeps());
    return NextResponse.json({ ok: true, message: result.message });
  } catch (err) {
    return handleRouteError(err);
  }
}
