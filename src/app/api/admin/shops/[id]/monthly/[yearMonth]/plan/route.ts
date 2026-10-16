import { NextResponse } from "next/server";
import { recordAdminAuditSafe } from "@/lib/admin/audit";
import { assertCanUseMonthly, parseYearMonthOr404, requireAdminApiShop } from "@/lib/admin/guard";
import { loadMonthlyView } from "@/lib/admin/monthly";
import { planFromGeneration } from "@/lib/admin/monthlyHelpers";
import { applyPlanEdits } from "@/lib/admin/planEdits";
import { adoptGenerationSchema, p7OutputSchema, planSaveSchema } from "@/lib/admin/schemas";
import { getVisitOfShop } from "@/lib/admin/visits";
import { getGeneration, getMonthly, upsertMonthly } from "@/lib/db";
import { assertSameOrigin, handleRouteError, HttpError, readJson } from "@/lib/http";

/**
 * 프리미엄 월간 계획(P7) — 매니저만, 프리미엄 가게만.
 *
 * POST /api/admin/shops/[id]/monthly/[yearMonth]/plan { generationId, visitId? }
 *   POST /api/ai/monthly-plan 이 만든 생성 기록을 이 달의 계획 초안으로 저장한다.
 *   계획 내용은 화면이 보낸 값이 아니라 서버에 저장된 생성 기록(shops/{id}/generations/{generationId})에서 읽는다.
 *
 * PUT  /api/admin/shops/[id]/monthly/[yearMonth]/plan { edits, status, baseGenerationId }
 *   매니저가 고친 글을 저장하고(초안) 확정한다. 날짜·주제 같은 모양은 저장된 계획 그대로 (planEdits.ts).
 */

type Ctx = RouteContext<"/api/admin/shops/[id]/monthly/[yearMonth]/plan">;

export async function POST(request: Request, ctx: Ctx) {
  try {
    assertSameOrigin(request);
    const { id, yearMonth } = await ctx.params;
    const { user, shop } = await requireAdminApiShop(id);
    assertCanUseMonthly(shop, "P7");
    const ym = parseYearMonthOr404(yearMonth);
    const body = await readJson(request, adoptGenerationSchema);

    const generation = await getGeneration(shop.id, body.generationId);
    if (!generation) throw new HttpError(404, "not_found", "생성 기록을 찾을 수 없어요.");
    const checked = planFromGeneration(generation, ym);
    if (!checked.ok) throw new HttpError(400, "invalid_request", checked.message);
    const visit = body.visitId ? await getVisitOfShop(body.visitId, shop.id) : null;

    await upsertMonthly(
      shop.id,
      ym,
      {
        plan: checked.plan,
        planMode: "plan",
        planStatus: "draft",
        planGenerationId: generation.id,
        ...(visit ? { visitId: visit.id, visitNotes: visit.visitNotes } : {}),
      },
      user.uid,
    );
    await recordAdminAuditSafe({ managerUid: user.uid, shopId: shop.id, action: "monthly.plan.adopt", targetId: ym });
    return NextResponse.json({ ok: true, monthly: await loadMonthlyView(shop.id, ym) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(request: Request, ctx: Ctx) {
  try {
    assertSameOrigin(request);
    const { id, yearMonth } = await ctx.params;
    const { user, shop } = await requireAdminApiShop(id);
    assertCanUseMonthly(shop, "P7");
    const ym = parseYearMonthOr404(yearMonth);
    const body = await readJson(request, planSaveSchema);

    const monthly = await getMonthly(shop.id, ym);
    const stored = p7OutputSchema.safeParse(monthly?.plan);
    if (!monthly || !stored.success) throw new HttpError(404, "not_found", "저장된 계획이 없어요. 먼저 계획을 만들어 주세요.");
    if (monthly.planGenerationId !== body.baseGenerationId) {
      throw new HttpError(409, "conflict", "그 사이 계획을 다시 만들었어요. 새로고침한 뒤 다시 고쳐 주세요.");
    }
    const merged = applyPlanEdits(stored.data, body.edits);
    if (!merged.ok) throw new HttpError(409, "conflict", merged.message);

    await upsertMonthly(shop.id, ym, { plan: merged.plan, planStatus: body.status }, user.uid);
    await recordAdminAuditSafe({
      managerUid: user.uid,
      shopId: shop.id,
      action: body.status === "confirmed" ? "monthly.plan.confirm" : "monthly.plan.save",
      targetId: ym,
    });
    return NextResponse.json({ ok: true, monthly: await loadMonthlyView(shop.id, ym) });
  } catch (err) {
    return handleRouteError(err);
  }
}
