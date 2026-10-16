import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { assertBillingOwner } from "@/lib/billing/access";
import { startCheckout } from "@/lib/billing/checkout";
import { defaultBillingDeps } from "@/lib/billing/deps";
import { checkoutRequestSchema } from "@/lib/billing/schemas";
import { handleRouteError, readJson } from "@/lib/http";

/**
 * POST /api/billing/checkout — 카드 등록창(토스)을 열 준비. 원장님 본인만.
 * 본문: { shopId, purpose: "subscribe" | "card", plan? }  (금액은 받지 않는다)
 * 응답: { ok, checkout: { clientKey, customerKey, successUrl, failUrl, customerName?, customerEmail? } }
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request, checkoutRequestSchema);
    const user = await requireApiUser();
    const shop = await assertBillingOwner(user, body.shopId);
    const checkout = await startCheckout(user, shop, { purpose: body.purpose, plan: body.plan }, defaultBillingDeps());
    return NextResponse.json({ ok: true, checkout }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleRouteError(err);
  }
}
