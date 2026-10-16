import { NextResponse } from "next/server";
import { recordAdminAuditSafe } from "@/lib/admin/audit";
import { assertCanKeepVisits, parseIdOr404, requireAdminApiShop } from "@/lib/admin/guard";
import { visitUpdateSchema } from "@/lib/admin/schemas";
import { assignTodoIds, toVisitView, uniquePhotos, unknownPhotoIds, visitDateProblem } from "@/lib/admin/visitHelpers";
import { getVisitOfShop, managerNameMap } from "@/lib/admin/visits";
import { deleteVisit, updateVisit } from "@/lib/db";
import { assertSameOrigin, handleRouteError, HttpError, readJson } from "@/lib/http";

/**
 * PATCH  /api/admin/shops/[id]/visits/[visitId] { 바꿀 칸만 } → { ok, visit }
 * DELETE /api/admin/shops/[id]/visits/[visitId]                → { ok }
 *
 * 매니저만. 주소의 가게의 방문 기록이 아니면 404 (다른 가게의 기록을 고치지 못하게).
 * 고치기는 프리미엄 가게만, 지우기(잘못 남긴 기록 정리)는 요금제와 상관없이 된다.
 */

type Ctx = RouteContext<"/api/admin/shops/[id]/visits/[visitId]">;

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    assertSameOrigin(request);
    const { id, visitId } = await ctx.params;
    const { user, shop } = await requireAdminApiShop(id);
    assertCanKeepVisits(shop);
    const current = await getVisitOfShop(parseIdOr404(visitId, "방문 기록을 찾을 수 없어요."), shop.id);
    const body = await readJson(request, visitUpdateSchema);

    const dateProblem = visitDateProblem(body.date ?? current.date, body.nextVisitAt !== undefined ? body.nextVisitAt : current.nextVisitAt);
    if (dateProblem) throw new HttpError(400, "invalid_request", dateProblem);
    if (body.visitNotes && unknownPhotoIds(body.visitNotes.photosTaken, shop).length > 0) {
      throw new HttpError(400, "invalid_request", "고른 사진을 찾을 수 없어요. 새로고침한 뒤 다시 골라 주세요.");
    }

    const visit = await updateVisit(current.id, {
      date: body.date,
      notes: body.notes,
      visitNotes: body.visitNotes ? { ...body.visitNotes, photosTaken: uniquePhotos(body.visitNotes.photosTaken) } : undefined,
      todo: body.todo ? assignTodoIds(body.todo) : undefined,
      nextVisitAt: body.nextVisitAt,
    });
    await recordAdminAuditSafe({ managerUid: user.uid, shopId: shop.id, action: "visit.update", targetId: visit.id });
    return NextResponse.json({ ok: true, visit: toVisitView(visit, await managerNameMap()) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    assertSameOrigin(request);
    const { id, visitId } = await ctx.params;
    const { user, shop } = await requireAdminApiShop(id);
    const current = await getVisitOfShop(parseIdOr404(visitId, "방문 기록을 찾을 수 없어요."), shop.id);

    await deleteVisit(current.id);
    await recordAdminAuditSafe({ managerUid: user.uid, shopId: shop.id, action: "visit.delete", targetId: current.id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
