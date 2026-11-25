import { NextResponse } from "next/server";
import { errorNote } from "@/lib/errorRef";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { ImageGenError, hasAlpha, isImageConfigured, upscaleImage } from "@/lib/auto/imageGen";
import { chargeCredits, creditsForResponse, getCreditStatus, refundCredits, type Charge } from "@/lib/credits/credits";
import { perkLockedMessage, printHqAllowed } from "@/lib/credits/plans";
import { getDesign, hqExists, hqName, readAsset, saveHq } from "@/lib/designs/designs";
import type { SessionUser } from "@/lib/types";

/**
 * POST /api/designs/{id}/upscale — 인쇄용 고화질: 이 디자인의 사진 한 장을 2배로 키운다.
 * body: { name } (사진 파일 이름). 유료 요금제·관리자만(lib/credits/plans.ts perks). 처음 한 번 100크레딧, 이미 만든 건 그대로 돌려준다.
 */

const bodySchema = z.object({ name: z.string().regex(/^[a-f0-9]{16}\.(jpg|png|webp)$/) });

export const maxDuration = 180;

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  try {
    user = await requireApiUser();
    const { id } = await ctx.params;
    const { name } = await readJson(request, bodySchema);
    await getDesign(user, id);
    const status = await getCreditStatus(user);
    if (!status.unlimited && !printHqAllowed(status.plan)) throw new HttpError(403, "plan_not_allowed", perkLockedMessage("printHq"));
    // 투명할 수 있는 사진(PNG·WebP, 나누기의 누끼 층)은 먼저 읽어 투명한지 본다 — 투명하면 .hq.png (P-004 2026-11-25)
    const early = name.endsWith(".jpg") ? null : await readAsset(user, id, name);
    if (!name.endsWith(".jpg") && !early) throw new HttpError(404, "not_found", "사진을 찾을 수 없어요.");
    const alpha = early ? await hasAlpha(early.buf) : false;
    if (await hqExists(user, id, name, alpha)) return NextResponse.json({ ok: true, url: `/api/designs/${id}/asset/${hqName(name, alpha)}`, credits: status.unlimited ? null : status.balance });
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "고화질 기능이 아직 연결되지 않았어요.");
    const src = early ?? (await readAsset(user, id, name));
    if (!src) throw new HttpError(404, "not_found", "사진을 찾을 수 없어요.");

    charge = await chargeCredits(user, "upscale");
    const out = await upscaleImage(src.buf, src.type);
    const url = await saveHq(user, id, name, out.buf, out.type === "image/png");
    return NextResponse.json({ ok: true, url, ...creditsForResponse(charge) });
  } catch (err) {
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof ImageGenError) return jsonError(502, "internal_error", `고화질로 만들지 못했어요. 잠시 후 다시 시도해 주세요.${errorNote("designs/upscale", err.code)}`);
    return handleRouteError(err);
  }
}
