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
import { CARD_PURPOSES, CARD_STYLES, CARD_TONES, CardsError, writeCards } from "@/lib/auto/cards";
import { fillShopFromProfile } from "@/lib/auto/cardShop";
import { getProfile } from "@/lib/profile/store";

/**
 * POST /api/auto/cards — 인스타 카드뉴스 한 세트의 글(5~8장 + 본문·해시태그)과 표지 사진 소재.
 * 유료 요금제·관리자만(lib/credits/plans.ts perks), 200크레딧 (표지 사진 1장 쿠폰 포함). 악용 막기: 같은 IP 하루 40번, 사이트 전체 하루 1000번.
 */

const bodySchema = z.object({
  text: z.string().trim().min(1).max(1600),
  style: z.enum(["", ...CARD_STYLES]).default(""),
  count: z.number().int().min(5).max(8).default(6),
  tone: z.enum(["", ...CARD_TONES]).default(""),
  purpose: z.enum(["", ...CARD_PURPOSES]).default(""),
});

const PER_IP_PER_DAY = 40;
const GLOBAL_PER_DAY = 1000;
const DAY = 24 * 60 * 60;

export const maxDuration = 90;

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
      rateLimit(`autocards:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autocards:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 만들 수 있는 카드뉴스 횟수를 다 썼어요. 내일 다시 써 주세요.",
      );

    charge = await chargeCredits(user, "cards");
    const [written, profile] = await Promise.all([
      writeCards(body),
      getProfile(user.uid).catch(() => null),
    ]);
    // 마지막 장 가게 이름·연락처: 글에 없으면 마이페이지 가게 정보로 빈 칸만 (P-006 2026-11-25)
    const result = { ...written, shop: fillShopFromProfile(written.shop, profile) };
    return NextResponse.json({
      ok: true,
      result,
      ticket: charge.newTicket ?? null,
      ...creditsForResponse(charge),
    });
  } catch (err) {
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof CardsError) {
      return jsonError(
        502,
        "internal_error",
        err.kind === "refusal"
          ? "이 내용으로는 만들 수 없어요. 문장을 바꿔 다시 시도해 주세요."
          : "카드뉴스 글을 만들지 못했어요. 다시 시도해 주세요.",
      );
    }
    return handleRouteError(err);
  }
}
