import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import {
  chargeCredits,
  creditsForResponse,
  getCreditStatus,
  refundCredits,
  type Charge,
} from "@/lib/credits/credits";
import { cardsAllowed, perkLockedMessage } from "@/lib/credits/plans";
import type { SessionUser } from "@/lib/types";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { CARD_TONES, CardsError, REWRITE_MODES, rewriteSlide } from "@/lib/auto/cards";

/**
 * POST /api/auto/cards/rewrite — 카드뉴스 한 장 문구 다시 쓰기 (더 짧게 / 더 자세히 / 더 재밌게).
 * 유료 요금제·관리자만(lib/credits/plans.ts perks), 100크레딧. 악용 막기: 같은 IP 하루 100번, 사이트 전체 하루 2000번.
 */

const bodySchema = z.object({
  slide: z.object({
    kind: z.enum(["cover", "content", "cta"]),
    title: z.string().max(40),
    body: z.string().max(160),
    points: z.array(z.string().max(40)).max(6),
  }),
  mode: z.enum(REWRITE_MODES),
  tone: z.enum(["", ...CARD_TONES]).default(""),
  facts: z.string().max(600).default(""),
});

const PER_IP_PER_DAY = 100;
const GLOBAL_PER_DAY = 2000;
const DAY = 24 * 60 * 60;

export const maxDuration = 60;

export async function POST(request: Request) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  try {
    user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured())
      return jsonError(503, "not_implemented", "카드뉴스 기능이 아직 연결되지 않았어요.");
    const status = await getCreditStatus(user);
    if (!status.unlimited && !cardsAllowed(status.plan))
      throw new HttpError(403, "forbidden", perkLockedMessage("cards"));
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autorewrite:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autorewrite:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 문구 다시 쓰기 횟수를 다 썼어요. 내일 다시 써 주세요.",
      );

    charge = await chargeCredits(user, "rewrite");
    const slide = await rewriteSlide(body);
    return NextResponse.json({ ok: true, slide, ...creditsForResponse(charge) });
  } catch (err) {
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof CardsError) {
      return jsonError(
        502,
        "internal_error",
        err.kind === "refusal"
          ? "이 내용으로는 다시 쓸 수 없어요."
          : "문구를 다시 쓰지 못했어요. 다시 시도해 주세요.",
      );
    }
    return handleRouteError(err);
  }
}
