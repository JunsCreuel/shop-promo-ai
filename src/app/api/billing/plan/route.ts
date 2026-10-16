import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { assertBillingOwner } from "@/lib/billing/access";
import { schedulePlanChange } from "@/lib/billing/actions";
import { defaultBillingDeps } from "@/lib/billing/deps";
import { planChangeRequestSchema } from "@/lib/billing/schemas";
import { handleRouteError, readJson } from "@/lib/http";

/**
 * POST /api/billing/plan — 다음 결제일부터 요금제 바꾸기 (지금과 같은 요금제면 예약 취소). 원장님 본인만.
 * 본문: { shopId, plan }
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request, planChangeRequestSchema);
    const user = await requireApiUser();
    const shop = await assertBillingOwner(user, body.shopId);
    const result = await schedulePlanChange(user, shop, body.plan, defaultBillingDeps());
    return NextResponse.json({ ok: true, message: result.message });
  } catch (err) {
    return handleRouteError(err);
  }
}
