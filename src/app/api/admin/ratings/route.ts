import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { ratingSummary, saveRating, tasteFor } from "@/lib/admin/ratings";
import { RATE_REASON_IDS, RATE_SIZE_IDS } from "@/lib/admin/ratingKinds";
import { INDUSTRIES } from "@/components/auto-banner/brief";
import { PURPOSES } from "@/components/auto-banner/options";
import { normalizePlan } from "@/components/auto-banner/layoutPlan";
import { STYLE_IDS, STYLE_PRESETS } from "@/components/auto-banner/presets";
import { SCENE_FONTS } from "@/components/scene3d/spec";

/**
 * GET  /api/admin/ratings — 디자인 평가 집계 (관리자만). ?industry=&size=&purpose= 를 주면 그 조건으로 분석 AI 에게 들어가는 취향 안내도
 * POST /api/admin/ratings — 시안 한 장 평가 저장 (id 를 주면 그 평가를 고침)
 */

const TREND_IDS = STYLE_IDS.filter((st) => Boolean(STYLE_PRESETS[st].layout));
const bodySchema = z.object({
  id: z
    .string()
    .regex(/^[a-f0-9]{20}$/)
    .optional(),
  industry: z.enum(INDUSTRIES.map((i) => i.id) as [string, ...string[]]),
  purpose: z.enum(
    PURPOSES.map((p) => p.id) as [
      (typeof PURPOSES)[number]["id"],
      ...(typeof PURPOSES)[number]["id"][],
    ],
  ),
  sizeId: z.enum(RATE_SIZE_IDS),
  variant: z.number().int().min(0).max(3),
  good: z.boolean(),
  reasons: z.array(z.enum(RATE_REASON_IDS)).max(RATE_REASON_IDS.length).default([]),
  memo: z.string().trim().max(200).default(""),
  plan: z.record(z.string(), z.unknown()),
  font: z
    .enum(SCENE_FONTS as [(typeof SCENE_FONTS)[number], ...(typeof SCENE_FONTS)[number][]])
    .default("bagel"),
  title: z.string().trim().max(80).default(""),
  measure: z
    .object({
      overlap: z.number().int().min(0).max(200),
      edge: z.number().int().min(0).max(200),
      contrast: z.number().int().min(0).max(200),
    })
    .optional(),
});

export async function GET(request?: Request) {
  try {
    await requireApiUser("manager");
    const q = request ? new URL(request.url).searchParams : null;
    const industry = q?.get("industry") ?? "";
    const known = INDUSTRIES.some((i) => i.id === industry);
    const [summary, guide] = await Promise.all([
      ratingSummary(),
      known
        ? tasteFor(
            industry,
            { sizeId: q?.get("size") ?? undefined, purpose: q?.get("purpose") ?? undefined },
            true,
          )
        : Promise.resolve(""),
    ]);
    return NextResponse.json(
      { ok: true, summary, guide },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser("manager");
    const body = await readJson(request, bodySchema);
    if (JSON.stringify(body.plan).length > 6000)
      throw new HttpError(400, "invalid_request", "설계가 너무 커요.");
    const plan = normalizePlan(body.plan, STYLE_IDS, TREND_IDS);
    if (!plan) throw new HttpError(400, "invalid_request", "설계를 읽지 못했어요.");
    const id = await saveRating({ ...body, plan, reasons: [...new Set(body.reasons)] }, user.uid);
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleRouteError(err);
  }
}
