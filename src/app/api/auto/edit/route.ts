import { NextResponse } from "next/server";
import { errorNote } from "@/lib/errorRef";
import { requireApiUser } from "@/lib/auth/guards";
import {
  chargeCredits,
  creditsForResponse,
  refundCredits,
  type Charge,
} from "@/lib/credits/credits";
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

const IMAGE_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const bodySchema = z.object({
  // 사진만 넣고 글은 비워도 된다 (넣은 사진과 어울리게 다듬기)
  instruction: z.string().trim().max(300),
  /** 사장님이 넣은 사진 (작게 줄인 것) */
  photo: z.string().max(1_500_000).regex(IMAGE_RE).optional(),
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
    if (!isAiConfigured())
      return jsonError(503, "not_implemented", "수정 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autoedit:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autoedit:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 수정 횟수를 다 썼어요. 내일 다시 써 주세요.",
      );

    if (!body.instruction && !body.photo)
      throw new HttpError(400, "invalid_request", "고칠 내용을 적어 주세요.");
    const m = body.photo?.match(IMAGE_RE);
    const photo = m
      ? { mediaType: m[1] as "image/jpeg" | "image/png" | "image/webp", data: m[2] }
      : null;
    charge = await chargeCredits(user, "edit");
    const out = await editDesign({ ...body, photo });
    return NextResponse.json({ ok: true, ...out, ...creditsForResponse(charge) });
  } catch (err) {
    // AI 가 실패하면 뺀 크레딧을 돌려준다
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof EditError) {
      return jsonError(
        502,
        "internal_error",
        err.kind === "refusal"
          ? "이 요청으로는 고칠 수 없어요."
          : `잠시 답하지 못했어요. 다시 시도해 주세요.${errorNote("auto/edit", err.code)}`,
      );
    }
    return handleRouteError(err);
  }
}
