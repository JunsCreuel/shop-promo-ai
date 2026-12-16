import { NextResponse } from "next/server";
import { z } from "zod";
import { recordCost } from "@/lib/admin/usage";
import { requireApiUser } from "@/lib/auth/guards";
import { isAiConfigured } from "@/lib/auto/analyze";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { HttpError, assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { GOAL_IDS, type Goal } from "@/lib/reels/brief";
import { lookSources } from "@/lib/reels/lookSources";
import { REEL_INDUSTRY_IDS, type ReelIndustry } from "@/lib/reels/refs";

/** POST /api/admin/reels/look — 관리자: 릴스 원본의 작은 화면들을 보고 무엇이 보이는지 적는다 (그림은 저장하지 않음) */
const line = (max: number) => z.string().max(max).default("");
const bodySchema = z.object({
  brief: z.object({
    industry: z.enum(REEL_INDUSTRY_IDS as [ReelIndustry, ...ReelIndustry[]]),
    goal: z.enum(GOAL_IDS as [Goal, ...Goal[]]),
    shop: line(40),
    product: line(60),
    price: line(200),
    until: line(60),
    contact: line(60),
    address: line(120),
    hours: line(120),
    notice: line(2000),
  }),
  sources: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        kind: z.enum(["photo", "video"]),
        length: z.number().min(0).max(3600),
        frames: z.array(z.object({ at: z.number().min(0).max(3600), jpeg: z.string().min(100).max(400_000).regex(/^[A-Za-z0-9+/]+=*$/) })).min(1).max(6),
      }),
    )
    .min(1)
    .max(12),
});

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser("manager");
    const { brief, sources } = await readJson(request, bodySchema);
    if (!isAiConfigured()) throw new HttpError(503, "internal_error", "글 AI 연결이 없어요.");
    const meter = newMeter();
    const seen = await withMeter(meter, () => lookSources(brief, sources)).catch((e) => {
      console.warn("[reels/look] 실패", e instanceof Error ? e.message : "error");
      return [];
    });
    await recordCost(user, "talk", meter, seen.length ? "ok" : "err");
    if (!seen.length) throw new HttpError(502, "internal_error", "원본을 살펴보지 못했어요. 다시 눌러 주세요.");
    return NextResponse.json({ ok: true, seen, cost: meterSummary(meter) });
  } catch (err) {
    return handleRouteError(err);
  }
}
