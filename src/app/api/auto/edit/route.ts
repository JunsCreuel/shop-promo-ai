import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { chargeCredits, creditsForResponse, refundCredits, type Charge } from "@/lib/credits/credits";
import type { SessionUser } from "@/lib/types";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { EditError, editDesign, editLayerSchema } from "@/lib/auto/edit";

/**
 * POST /api/auto/edit — 말로 고치기: 원장님 요청대로 지금 디자인의 레이어를 고친다 (바꿀 칸만 돌려줌).
 * 로그인한 원장님만, 100크레딧. 악용 막기: 같은 IP 하루 60번, 사이트 전체 하루 1200번.
 */

const bodySchema = z.object({
  instruction: z.string().trim().min(1).max(300),
  size: z.object({ w: z.number().positive().max(20000), h: z.number().positive().max(20000) }),
  background: z.string().max(30).default(""),
  layers: z.array(editLayerSchema).max(120),
});

const PER_IP_PER_DAY = 60;
const GLOBAL_PER_DAY = 1200;
const DAY = 24 * 60 * 60;

export const maxDuration = 120;

export async function POST(request: Request) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  try {
    user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return jsonError(503, "not_implemented", "AI 수정 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`autoedit:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("autoedit:global", GLOBAL_PER_DAY, DAY)]);
    if (!perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 쓸 수 있는 AI 수정 횟수를 다 썼어요. 내일 다시 써 주세요.");

    charge = await chargeCredits(user, "edit");
    const out = await editDesign(body);
    return NextResponse.json({ ok: true, ...out, ...creditsForResponse(charge) });
  } catch (err) {
    // AI 가 실패하면 뺀 크레딧을 돌려준다
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof EditError) {
      return jsonError(502, "internal_error", err.kind === "refusal" ? "이 요청으로는 고칠 수 없어요." : `AI가 잠시 답하지 못했어요. 다시 시도해 주세요.${err.code ? ` (원인 코드 ${err.code})` : ""}`);
    }
    return handleRouteError(err);
  }
}
