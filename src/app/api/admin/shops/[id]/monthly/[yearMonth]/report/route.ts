import { NextResponse } from "next/server";
import { recordAdminAuditSafe, type AdminAuditAction } from "@/lib/admin/audit";
import { assertCanUseMonthly, parseYearMonthOr404, requireAdminApiShop } from "@/lib/admin/guard";
import { loadMonthlyView } from "@/lib/admin/monthly";
import { reportFromGeneration } from "@/lib/admin/monthlyHelpers";
import { adoptGenerationSchema, p8OutputSchema, reportSaveSchema } from "@/lib/admin/schemas";
import { getGeneration, getMonthly, upsertMonthly } from "@/lib/db";
import { assertSameOrigin, handleRouteError, HttpError, readJson } from "@/lib/http";

/**
 * 프리미엄 월간 리포트(P8) — 매니저만, 프리미엄 가게만. 자동으로 보내지 않는다 (매니저가 카카오톡으로 직접 보냄).
 *
 * POST /api/admin/shops/[id]/monthly/[yearMonth]/report { generationId }
 *   POST /api/ai/monthly-report 가 만든 생성 기록을 이 달의 리포트 초안으로 저장한다 (서버의 생성 기록에서 읽음).
 *
 * PUT  /api/admin/shops/[id]/monthly/[yearMonth]/report { kakaoMessage, nextMonthSuggestions, status, baseGenerationId }
 *   status: draft(고쳐서 저장) → confirmed(확인 완료, 보내기 전) → sent(보냄 표시).
 *   "보냄"은 확인을 누른 뒤에만 된다 (engine-prompts.md P8: 매니저가 확인해야 발송 대기).
 */

type Ctx = RouteContext<"/api/admin/shops/[id]/monthly/[yearMonth]/report">;

const AUDIT_BY_STATUS: Record<"draft" | "confirmed" | "sent", AdminAuditAction> = {
  draft: "monthly.report.save",
  confirmed: "monthly.report.confirm",
  sent: "monthly.report.sent",
};

export async function POST(request: Request, ctx: Ctx) {
  try {
    assertSameOrigin(request);
    const { id, yearMonth } = await ctx.params;
    const { user, shop } = await requireAdminApiShop(id);
    assertCanUseMonthly(shop, "P8");
    const ym = parseYearMonthOr404(yearMonth);
    const body = await readJson(request, adoptGenerationSchema);

    const generation = await getGeneration(shop.id, body.generationId);
    if (!generation) throw new HttpError(404, "not_found", "생성 기록을 찾을 수 없어요.");
    const checked = reportFromGeneration(generation, ym);
    if (!checked.ok) throw new HttpError(400, "invalid_request", checked.message);

    await upsertMonthly(
      shop.id,
      ym,
      { report: checked.report, reportStatus: "draft", reportGenerationId: generation.id },
      user.uid,
    );
    await recordAdminAuditSafe({ managerUid: user.uid, shopId: shop.id, action: "monthly.report.adopt", targetId: ym });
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
    assertCanUseMonthly(shop, "P8");
    const ym = parseYearMonthOr404(yearMonth);
    const body = await readJson(request, reportSaveSchema);

    const monthly = await getMonthly(shop.id, ym);
    const stored = p8OutputSchema.safeParse(monthly?.report);
    if (!monthly || !stored.success) throw new HttpError(404, "not_found", "저장된 리포트가 없어요. 먼저 리포트를 만들어 주세요.");
    if (monthly.reportGenerationId !== body.baseGenerationId) {
      throw new HttpError(409, "conflict", "그 사이 리포트를 다시 만들었어요. 새로고침한 뒤 다시 고쳐 주세요.");
    }
    if (body.status === "sent" && monthly.reportStatus !== "confirmed" && monthly.reportStatus !== "sent") {
      throw new HttpError(409, "conflict", "먼저 리포트를 확인하고 '확인 완료'를 눌러 주세요.");
    }

    await upsertMonthly(
      shop.id,
      ym,
      {
        report: { ...stored.data, kakaoMessage: body.kakaoMessage, nextMonthSuggestions: body.nextMonthSuggestions },
        reportStatus: body.status,
      },
      user.uid,
    );
    await recordAdminAuditSafe({ managerUid: user.uid, shopId: shop.id, action: AUDIT_BY_STATUS[body.status], targetId: ym });
    return NextResponse.json({ ok: true, monthly: await loadMonthlyView(shop.id, ym) });
  } catch (err) {
    return handleRouteError(err);
  }
}
