import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { assertBillingOwner } from "@/lib/billing/access";
import { confirmCheckout } from "@/lib/billing/checkout";
import { defaultBillingDeps } from "@/lib/billing/deps";
import { confirmRequestSchema } from "@/lib/billing/schemas";
import { handleRouteError, readJson } from "@/lib/http";

/**
 * POST /api/billing/confirm — 카드 등록창에서 돌아온 뒤: 빌링키 발급 → 첫 달 결제(또는 카드 바꾸기).
 * 본문: { shopId, checkoutId, customerKey?, authKey? }  (금액·요금제는 받지 않는다. 서버에 저장된 checkout 과 설정 가격으로만)
 * 응답: 200 { ok, status: "paid" | "card_updated", message } / 202 { ok, status: "pending", message } / 오류 { ok:false, code, message }
 * 여러 번 불러도 같은 결과 (두 번 결제되지 않음).
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request, confirmRequestSchema);
    const user = await requireApiUser();
    const shop = await assertBillingOwner(user, body.shopId);
    const result = await confirmCheckout(
      user,
      shop,
      { checkoutId: body.checkoutId, customerKey: body.customerKey, authKey: body.authKey },
      defaultBillingDeps(),
    );
    return NextResponse.json(
      { ok: true, status: result.status, message: result.message },
      { status: result.status === "pending" ? 202 : 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
