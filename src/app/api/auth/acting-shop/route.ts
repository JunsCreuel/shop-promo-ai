import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ACTING_SHOP_COOKIE_NAME } from "@/lib/auth/constants";
import { assertCanEditShop, requireApiUser } from "@/lib/auth/guards";
import { sessionCookieOptions } from "@/lib/auth/session";
import { assertSameOrigin, handleRouteError, readJson } from "@/lib/http";

/**
 * 매니저의 "대신 수정하기".
 * POST   /api/auth/acting-shop { shopId } → acting_shop 쿠키를 만든다
 *        매니저만, 그리고 프리미엄 가게만 (mvp-spec "매니저가 대신 수정"은 프리미엄). 아니면 403 plan_not_allowed.
 *        라이트·스탠다드 가게는 관리자 화면에서 보기만 한다.
 * DELETE /api/auth/acting-shop             → 쿠키를 지운다
 * 대시보드는 이 쿠키로 "지금 다루는 가게"를 정한다 (lib/auth/context.ts).
 */

const bodySchema = z.object({ shopId: z.string().min(1) });

export async function POST(request: Request) {
  try {
    const user = await requireApiUser("manager");
    const { shopId } = await readJson(request, bodySchema);
    const shop = await assertCanEditShop(user, shopId);
    const cookieStore = await cookies();
    cookieStore.set(ACTING_SHOP_COOKIE_NAME, shop.id, sessionCookieOptions());
    return NextResponse.json({ ok: true, shopId: shop.id });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const cookieStore = await cookies();
    cookieStore.delete(ACTING_SHOP_COOKIE_NAME);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
