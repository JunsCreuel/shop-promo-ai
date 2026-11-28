import { NextResponse } from "next/server";
import { z } from "zod";
import { errorNote } from "@/lib/errorRef";
import { requireApiUser } from "@/lib/auth/guards";
import { chargeCredits, creditsForResponse, refundCredits, type Charge } from "@/lib/credits/credits";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { detachAt } from "@/lib/auto/fullResSplit";

/**
 * POST /api/auto/detach — 편집기 "고치기 · 이것도 떼기" (2026-11-19, 50크레딧 사용자 선택).
 * 배경 그림 + 누른 자리(원본 좌표) → 그 물건을 원본 크기로 오린 새 레이어 + 그 자리를 지우고 메운 배경. 물건을 못 찾거나 실패하면 돌려준다.
 * 2026-11-28 대표 결정(P-016) "물건 떼기 그냥 없애": 손님 화면에서 뺐고 이 API 는 관리자만 (지우기는 따로 여쭘, 목록 docs/agents/round1/P-016-edit-mode.md).
 */
const PER_IP_PER_DAY = 150;
const GLOBAL_PER_DAY = 4000;
const DAY = 24 * 60 * 60;

const bodySchema = z.object({
  image: z.string().max(14_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
  x: z.number().finite().min(0).max(5000),
  y: z.number().finite().min(0).max(5000),
});

export const maxDuration = 120;

export async function POST(request: Request) {
  let charge: Charge | null = null;
  const user = await requireApiUser("manager").catch((e) => e as Error);
  try {
    if (user instanceof Error) throw user;
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "이것도 떼기가 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`autodetach:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("autodetach:global", GLOBAL_PER_DAY, DAY)]);
    if (!perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.");
    charge = await chargeCredits(user, "detach");
    const out = await detachAt({ image: body.image, x: body.x, y: body.y });
    return NextResponse.json({ ok: true, layer: out.layer, plate: out.plate, ...creditsForResponse(charge) });
  } catch (err) {
    if (charge && !(user instanceof Error)) await refundCredits(user, charge);
    if (err instanceof HttpError) return handleRouteError(err);
    if (err instanceof Error && err.message === "not-found") return jsonError(422, "invalid_request", "그 자리에서 뗄 물건을 찾지 못했어요. 물건 한가운데를 눌러 주세요.");
    const code = String((err as { status?: unknown }).status ?? (err instanceof Error ? err.message.slice(0, 20) : "api"));
    return handleRouteError(new HttpError(502, "internal_error", `떼지 못했어요.${errorNote("auto/detach", code)}`));
  }
}
