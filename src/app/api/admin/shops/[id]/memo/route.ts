import { NextResponse } from "next/server";
import { recordAdminAuditSafe } from "@/lib/admin/audit";
import { requireAdminApiShop } from "@/lib/admin/guard";
import { memoBodySchema } from "@/lib/admin/schemas";
import { updateShop } from "@/lib/db";
import { assertSameOrigin, handleRouteError, readJson } from "@/lib/http";

/**
 * PUT /api/admin/shops/[id]/memo { managerMemo }
 * 매니저 메모 저장. 매니저만 (모든 요금제 가게). 원장님·손님 화면에는 보이지 않는 값이다.
 */
export async function PUT(request: Request, ctx: RouteContext<"/api/admin/shops/[id]/memo">) {
  try {
    assertSameOrigin(request);
    const { id } = await ctx.params;
    const { user, shop } = await requireAdminApiShop(id);
    const body = await readJson(request, memoBodySchema);

    const updated = await updateShop(shop.id, { managerMemo: body.managerMemo });
    await recordAdminAuditSafe({ managerUid: user.uid, shopId: shop.id, action: "memo.update" });
    return NextResponse.json({ ok: true, managerMemo: updated.managerMemo });
  } catch (err) {
    return handleRouteError(err);
  }
}
