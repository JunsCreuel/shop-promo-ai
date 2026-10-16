import { NextResponse } from "next/server";
import { recordAdminAuditSafe } from "@/lib/admin/audit";
import { assertCanUseMonthly, parseYearMonthOr404, requireAdminApiShop } from "@/lib/admin/guard";
import { loadMonthlyView } from "@/lib/admin/monthly";
import { monthlyNotesSchema } from "@/lib/admin/schemas";
import { getVisitOfShop } from "@/lib/admin/visits";
import { upsertMonthly } from "@/lib/db";
import { assertSameOrigin, handleRouteError, readJson } from "@/lib/http";

/**
 * GET   /api/admin/shops/[id]/monthly/[yearMonth] → { ok, monthly }
 * PATCH /api/admin/shops/[id]/monthly/[yearMonth] { lastMonthNotes?, managerNotes?, ownerNumbers?, visitId? } → { ok, monthly }
 *
 * 프리미엄 월간 계획(P7)·리포트(P8)에 넣을 메모 저장. 매니저만, 프리미엄 가게만.
 * 저장 위치: shops/{id}/monthly/{yyyy-mm} (월간 저장소 upsertMonthly)
 */

type Ctx = RouteContext<"/api/admin/shops/[id]/monthly/[yearMonth]">;

export async function GET(_request: Request, ctx: Ctx) {
  try {
    const { id, yearMonth } = await ctx.params;
    const { shop } = await requireAdminApiShop(id);
    assertCanUseMonthly(shop);
    const ym = parseYearMonthOr404(yearMonth);
    return NextResponse.json({ ok: true, monthly: await loadMonthlyView(shop.id, ym) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    assertSameOrigin(request);
    const { id, yearMonth } = await ctx.params;
    const { user, shop } = await requireAdminApiShop(id);
    assertCanUseMonthly(shop);
    const ym = parseYearMonthOr404(yearMonth);
    const body = await readJson(request, monthlyNotesSchema);
    // 다른 가게의 방문 기록을 연결하지 못하게
    if (body.visitId) await getVisitOfShop(body.visitId, shop.id);

    await upsertMonthly(shop.id, ym, body, user.uid);
    await recordAdminAuditSafe({ managerUid: user.uid, shopId: shop.id, action: "monthly.notes", targetId: ym });
    return NextResponse.json({ ok: true, monthly: await loadMonthlyView(shop.id, ym) });
  } catch (err) {
    return handleRouteError(err);
  }
}
