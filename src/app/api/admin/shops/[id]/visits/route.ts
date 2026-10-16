import { NextResponse } from "next/server";
import { recordAdminAuditSafe } from "@/lib/admin/audit";
import { assertCanKeepVisits, requireAdminApiShop } from "@/lib/admin/guard";
import { visitCreateSchema } from "@/lib/admin/schemas";
import { assignTodoIds, toVisitView, uniquePhotos, unknownPhotoIds, visitDateProblem } from "@/lib/admin/visitHelpers";
import { listVisitViews } from "@/lib/admin/visits";
import { createVisit } from "@/lib/db";
import { assertSameOrigin, handleRouteError, HttpError, readJson } from "@/lib/http";

/**
 * GET  /api/admin/shops/[id]/visits → { ok, visits }  방문 기록 목록 (최근 방문일 순)
 * POST /api/admin/shops/[id]/visits { date, notes, visitNotes, todo, nextVisitAt } → { ok, visit }
 *
 * 매니저만. 기록을 남기는 것은 방문이 포함된 요금제(프리미엄) 가게만.
 * 남긴 매니저(managerUid)와 가게(shopId)는 본문이 아니라 로그인·주소로 서버가 정한다.
 */

export async function GET(_request: Request, ctx: RouteContext<"/api/admin/shops/[id]/visits">) {
  try {
    const { id } = await ctx.params;
    const { shop } = await requireAdminApiShop(id);
    return NextResponse.json({ ok: true, visits: await listVisitViews(shop.id) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request, ctx: RouteContext<"/api/admin/shops/[id]/visits">) {
  try {
    assertSameOrigin(request);
    const { id } = await ctx.params;
    const { user, shop } = await requireAdminApiShop(id);
    assertCanKeepVisits(shop);
    const body = await readJson(request, visitCreateSchema);

    const dateProblem = visitDateProblem(body.date, body.nextVisitAt);
    if (dateProblem) throw new HttpError(400, "invalid_request", dateProblem);
    if (unknownPhotoIds(body.visitNotes.photosTaken, shop).length > 0) {
      throw new HttpError(400, "invalid_request", "고른 사진을 찾을 수 없어요. 새로고침한 뒤 다시 골라 주세요.");
    }

    const visit = await createVisit({
      shopId: shop.id,
      managerUid: user.uid,
      date: body.date,
      notes: body.notes,
      visitNotes: { ...body.visitNotes, photosTaken: uniquePhotos(body.visitNotes.photosTaken) },
      todo: assignTodoIds(body.todo),
      nextVisitAt: body.nextVisitAt,
    });
    await recordAdminAuditSafe({ managerUid: user.uid, shopId: shop.id, action: "visit.create", targetId: visit.id });
    return NextResponse.json({ ok: true, visit: toVisitView(visit, new Map([[user.uid, user.name || user.email]])) });
  } catch (err) {
    return handleRouteError(err);
  }
}
