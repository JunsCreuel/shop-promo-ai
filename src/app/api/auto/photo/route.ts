import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import {
  chargeCredits,
  creditsForResponse,
  getCreditStatus,
  refundCredits,
  type Charge,
} from "@/lib/credits/credits";
import { trialLocked, trialLockedMessage } from "@/lib/credits/trialLock";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { errorNote } from "@/lib/errorRef";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { PHOTO_TOOLS, editPhoto, type PhotoTool } from "@/lib/auto/photoEdit";

/**
 * POST /api/auto/photo — 사진 편집기 (2026-11-20 P-030): 사장님 사진 한 장 + 도구 → 바꾼 사진 한 장.
 * 크레딧 = 배경 지우기 50 · 선명하게 50 · 스튜디오 사진 200, 실패하면 돌려준다. 사진은 저장하지 않는다.
 * 악용 막기: 같은 IP 하루 60번, 사이트 전체 하루 2000번.
 */
const IMAGE_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const bodySchema = z.object({
  image: z.string().max(7_000_000).regex(IMAGE_RE),
  tool: z.enum(Object.keys(PHOTO_TOOLS) as [PhotoTool, ...PhotoTool[]]),
});

const PER_IP_PER_DAY = 60;
const GLOBAL_PER_DAY = 2000;
const DAY = 24 * 60 * 60;

export const maxDuration = 120;

export async function POST(request: Request) {
  let charge: Charge | null = null;
  const user = await requireApiUser().catch((e) => e as Error);
  try {
    if (user instanceof Error) throw user;
    const body = await readJson(request, bodySchema);
    // P-008 R1: 무료 체험은 홍보물 하나 — 사진 편집이 체험 몫을 먹지 않게 막는다 (크레딧 빼기 전)
    if (trialLocked(await getCreditStatus(user)))
      throw new HttpError(403, "plan_not_allowed", trialLockedMessage("사진 편집"));
    if (!isImageConfigured())
      return jsonError(503, "not_implemented", "사진 편집이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autophoto:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autophoto:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 사진 편집 횟수를 다 썼어요. 내일 다시 해 주세요.",
      );

    charge = await chargeCredits(user, PHOTO_TOOLS[body.tool]);
    const image = await editPhoto(body.tool, body.image);
    return NextResponse.json({ ok: true, image, ...creditsForResponse(charge) });
  } catch (err) {
    if (charge && !(user instanceof Error)) await refundCredits(user, charge);
    if (err instanceof HttpError) return handleRouteError(err);
    const code = String(
      (err as { status?: unknown }).status ??
        (err instanceof Error ? err.message.slice(0, 20) : "api"),
    );
    return handleRouteError(
      new HttpError(
        502,
        "internal_error",
        `사진을 바꾸지 못했어요. 쓴 횟수는 돌려드렸어요.${errorNote("auto/photo", code)}`,
      ),
    );
  }
}
