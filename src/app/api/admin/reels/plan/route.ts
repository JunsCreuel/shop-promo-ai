import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { REEL_INDUSTRY_IDS, REEL_KIND_IDS, type ReelIndustry, type ReelKind } from "@/lib/reels/refs";
import { writeReelPlan } from "@/lib/reels/writePlan";

/**
 * POST /api/admin/reels/plan — 관리자: 알릴 내용으로 릴스 제목 · 장면 자막 · 인스타 글을 짠다.
 * 사진 · 영상은 받지 않는다 (영상은 화면에서 만든다). 원가는 글 대화(talk) 통에 적는다.
 */
const line = (max: number) => z.string().max(max).default("");
const bodySchema = z.object({
  industry: z.enum(REEL_INDUSTRY_IDS as [ReelIndustry, ...ReelIndustry[]]),
  kind: z.enum(REEL_KIND_IDS as [ReelKind, ...ReelKind[]]),
  shop: z.string().trim().min(1).max(40),
  notice: z.string().trim().min(1).max(2000),
  info: z.object({ price: line(120), address: line(120), hours: line(120), booking: line(120) }).default({ price: "", address: "", hours: "", booking: "" }),
  shots: z.array(line(80)).min(1).max(10),
});

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser("manager");
    const order = await readJson(request, bodySchema);
    if (!isAiConfigured()) throw new HttpError(503, "internal_error", "글 AI 연결이 없어요.");
    const meter = newMeter();
    const plan = await withMeter(meter, () => writeReelPlan(order)).catch((e) => {
      console.warn("[reels] 실패", e instanceof Error ? e.message : "error");
      return null;
    });
    await recordCost(user, "talk", meter, plan ? "ok" : "err");
    if (!plan) throw new HttpError(502, "internal_error", "글을 짜지 못했어요. 다시 눌러 주세요.");
    return NextResponse.json({ ok: true, plan, cost: meterSummary(meter) });
  } catch (err) {
    return handleRouteError(err);
  }
}
