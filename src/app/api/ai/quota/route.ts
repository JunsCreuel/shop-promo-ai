import { NextResponse } from "next/server";
import { quotaQuerySchema } from "@/lib/ai/requests";
import { handleEngineError } from "@/lib/ai/service/engine";
import { assertCanAccessShop, requireApiUser } from "@/lib/auth";
import { aiErrorResponse } from "@/lib/http";
import { assertRateLimit } from "@/lib/quota/gate";
import { getQuotaSummary } from "@/lib/quota/summary";
import type { QuotaResponse } from "@/lib/types/api";

/**
 * GET /api/ai/quota?shopId= — 이번 달 남은 생성 횟수 (QuotaSummary)
 * 원장님은 자기 가게만, 매니저는 어느 가게든. 실패도 AiResult 실패 모양.
 */
export async function GET(request: Request) {
  try {
    const user = await requireApiUser();
    const parsed = quotaQuerySchema.safeParse({ shopId: new URL(request.url).searchParams.get("shopId") ?? "" });
    if (!parsed.success) return aiErrorResponse(400, "invalid_request", "가게를 골라 주세요.");
    const shop = await assertCanAccessShop(user, parsed.data.shopId);
    await assertRateLimit(user.uid, "quota");
    const summary = await getQuotaSummary(shop);
    if (!summary) return aiErrorResponse(500, "internal_error", "남은 횟수를 읽지 못했어요. 잠시 후 다시 시도해 주세요.");
    const body: QuotaResponse = { ok: true, data: summary };
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleEngineError(err);
  }
}
