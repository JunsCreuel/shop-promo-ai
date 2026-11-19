import { NextResponse } from "next/server";
import { z } from "zod";
import { errorNote } from "@/lib/errorRef";
import { requireApiUser } from "@/lib/auth/guards";
import { chargeCredits, creditsForResponse, refundCredits, type Charge } from "@/lib/credits/credits";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { eraseRegion } from "@/lib/auto/fullResSplit";

/**
 * POST /api/auto/erase — 편집기 "고치기 · 지우개" (2026-11-19, 50크레딧 사용자 선택).
 * 배경 그림 + 손님이 칠한 마스크(흰색 = 지울 곳) → 칠한 곳만 지우고 메운 배경 (원본 크기, 칠하지 않은 곳은 원본 픽셀 그대로). 실패하면 돌려준다.
 */
const PER_IP_PER_DAY = 150;
const GLOBAL_PER_DAY = 4000;
const DAY = 24 * 60 * 60;
const IMAGE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const bodySchema = z.object({
  image: z.string().max(14_000_000).regex(IMAGE),
  mask: z.string().max(4_000_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/),
});

export const maxDuration = 120;

export async function POST(request: Request) {
  let charge: Charge | null = null;
  const user = await requireApiUser().catch((e) => e as Error);
  try {
    if (user instanceof Error) throw user;
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "지우개가 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`autoerase:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("autoerase:global", GLOBAL_PER_DAY, DAY)]);
    if (!perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.");
    charge = await chargeCredits(user, "erase");
    const out = await eraseRegion({ image: body.image, mask: body.mask });
    return NextResponse.json({ ok: true, image: out.image, ...creditsForResponse(charge) });
  } catch (err) {
    if (charge && !(user instanceof Error)) await refundCredits(user, charge);
    if (err instanceof HttpError) return handleRouteError(err);
    if (err instanceof Error && err.message === "empty-mask") return jsonError(400, "invalid_request", "지울 곳을 칠해 주세요.");
    const code = String((err as { status?: unknown }).status ?? (err instanceof Error ? err.message.slice(0, 20) : "api"));
    return handleRouteError(new HttpError(502, "internal_error", `지우지 못했어요.${errorNote("auto/erase", code)}`));
  }
}
