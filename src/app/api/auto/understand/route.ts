import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { understand } from "@/lib/auto/understand";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost, recordUsage } from "@/lib/admin/usage";
import { UNDERSTAND_MAX, UNDERSTAND_OPEN } from "@/components/auto-banner/agent/understandCheck";

/**
 * POST /api/auto/understand — 사장님 자유 글을 주문서 칸에 나눠 넣기 (P-023 2단계, 크레딧 없음).
 * 지금은 관리자만 (UNDERSTAND_OPEN = false). 손님에게 열 때 대표에게 묻고 횟수 제한(같은 연결 하루 30 · 전체 3,000)을 같이 켠다.
 * 글 AI 가 안 되거나 실패하면 result: null — 화면은 조용히 지금 규칙 흐름(carryOver)으로 간다. 원가는 관리자 통계 cost.understand.
 */
const bodySchema = z.object({
  text: z.string().min(1).max(UNDERSTAND_MAX),
  industry: z.enum(["", "food", "cafe", "fitness", "skin", "hair", "nail", "clinic", "academy", "store", "etc"]).default(""),
  situation: z.string().max(40).default(""),
});

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser(UNDERSTAND_OPEN ? undefined : "manager");
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return NextResponse.json({ ok: true, result: null });
    const meter = newMeter();
    try {
      const result = await withMeter(meter, () => understand(body));
      await Promise.all([recordCost(user, "understand", meter, "ok"), recordUsage(user, "understand")]);
      return NextResponse.json({ ok: true, result, ...(user.role === "manager" ? { cost: meterSummary(meter) } : {}) });
    } catch {
      await recordCost(user, "understand", meter, "err");
      return NextResponse.json({ ok: true, result: null });
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
