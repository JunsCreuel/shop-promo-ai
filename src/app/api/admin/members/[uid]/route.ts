import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { grantPlan } from "@/lib/admin/members";
import { PLAN_IDS } from "@/lib/credits/plans";

/**
 * POST /api/admin/members/{uid} — 회원 등급 지급 (관리자만). 결제가 붙기 전 임시 방법.
 * body: { plan: "free" | "starter" | "pro" | "ultra" } → 그 등급의 한 달 크레딧으로 채움, planLogs 에 기록 (2026-11-18 요금제 바꿈)
 */
const bodySchema = z.object({ plan: z.enum(PLAN_IDS) });

export async function POST(request: Request, ctx: { params: Promise<{ uid: string }> }) {
  try {
    const me = await requireApiUser("manager");
    const { uid } = await ctx.params;
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(uid))
      throw new HttpError(400, "invalid_request", "회원을 찾을 수 없어요.");
    const body = await readJson(request, bodySchema);
    try {
      const r = await grantPlan(uid, body.plan, me.email || me.uid);
      return NextResponse.json({ ok: true, ...r });
    } catch (e) {
      if (e instanceof Error && e.message === "no_user")
        throw new HttpError(404, "not_found", "회원을 찾을 수 없어요.");
      throw e;
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
