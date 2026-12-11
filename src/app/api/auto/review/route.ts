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
import { EditError, editLayerSchema, reviewDesign } from "@/lib/auto/edit";
import { groupOf, pickRefs, shapeOf } from "@/lib/auto/refs";
import { recordReview } from "@/lib/admin/usage";

/**
 * POST /api/auto/review — AI 검수: 다 그린 배너(작게 찍은 그림) + 레이어를 받아, 상용 배너 레퍼런스와 비교해 고칠 칸만 돌려준다.
 * 새 디자인 쿠폰(ticket)이 있으면 한 번 무료, 아니면 100크레딧. 악용 막기: 같은 IP 하루 80번, 사이트 전체 하루 2000번.
 */

const IMAGE_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const bodySchema = z.object({
  draft: z.string().max(1_500_000).regex(IMAGE_RE),
  size: z.object({ w: z.number().positive().max(20000), h: z.number().positive().max(20000) }),
  background: z.string().max(30).default(""),
  layers: z.array(editLayerSchema).max(120),
  facts: z.string().max(800).default(""),
  industry: z.string().max(60).default(""),
  ticket: z.string().max(60).optional(),
});

const PER_IP_PER_DAY = 80;
const GLOBAL_PER_DAY = 2000;
const DAY = 24 * 60 * 60;

export const maxDuration = 90;

export async function POST(request: Request) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  try {
    user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured())
      return jsonError(503, "not_implemented", "검수 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autoreview:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autoreview:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 검수 횟수를 다 썼어요. 내일 다시 써 주세요.",
      );

    const m = body.draft.match(IMAGE_RE)!;
    charge = await chargeCredits(user, "review", body.ticket);
    const refs = await pickRefs(groupOf(body.industry), shapeOf(body.size.w, body.size.h), 2);
    const out = await reviewDesign({
      draft: { mediaType: m[1] as "image/jpeg" | "image/png" | "image/webp", data: m[2] },
      refs: refs.map((r) => ({ data: r.data, note: r.ref.note })),
      size: body.size,
      background: body.background,
      layers: body.layers,
      facts: body.facts,
    });
    await recordReview(out.ready, out.flaws);
    return NextResponse.json({
      ok: true,
      ...out,
      refs: refs.length,
      ...creditsForResponse(charge),
    });
  } catch (err) {
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof EditError) {
      return jsonError(
        502,
        "internal_error",
        err.kind === "refusal"
          ? "이 디자인은 검수할 수 없어요."
          : `검수가 잠시 답하지 못했어요.${errorNote("auto/review", err.code)}`,
      );
    }
    return handleRouteError(err);
  }
}
