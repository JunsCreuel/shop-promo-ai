import { NextResponse } from "next/server";
import { errorNote } from "@/lib/errorRef";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { chargeCredits, creditsForResponse, refundCredits, type Charge } from "@/lib/credits/credits";
import type { SessionUser } from "@/lib/types";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { recordTime } from "@/lib/admin/usage";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { FINISH_ASPECTS, FINISH_STYLES, FinishError, finishRender, type FinishStyle } from "@/lib/auto/finish";

/**
 * POST /api/auto/finish — 3D 마무리 렌더 (2026-11-12): 브라우저가 그린 3D 밑그림을 고급 3D 렌더로 다시 그린다.
 * 새 디자인 쿠폰(ticket)으로 한 번 무료, 그 뒤에는 100크레딧 (CREDIT_COST.finish).
 * auto = 화면이 시안을 고르자마자 알아서 부른 요청: 쿠폰으로 무료일 때만 진행한다 (손님 모르게 크레딧을 쓰지 않는다).
 * 글자가 밑그림과 다르게 나오면 서버가 한 번 더 그리고, 그래도 다르면 실패 (크레딧·쿠폰은 돌려준다).
 */

/** 소품을 가리키는 업종 말 (지시문에 들어가는 영어. 손님 글은 지시문에 넣지 않는다 — 입체 글자로 그릴 글만 따옴표 안에) */
const INDUSTRY: Record<string, string> = { skin: "skincare cream jar", nail: "nail polish bottle", hair: "hair comb", food: "rice bowl with chopsticks", cafe: "coffee cup", fitness: "dumbbell", clinic: "medical cross", academy: "pencil", store: "gift box", etc: "gift box" };

const bodySchema = z.object({
  /** 3D 밑그림 (브라우저가 그린 것, JPEG) */
  image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/),
  /** 밑그림에 입체 글자로 들어 있는 글 (제목 줄·혜택 숫자) */
  texts: z.array(z.string().trim().min(1).max(30)).min(1).max(5),
  aspect: z.enum(FINISH_ASPECTS),
  style: z.enum(Object.keys(FINISH_STYLES) as [FinishStyle, ...FinishStyle[]]),
  industry: z.string().max(20).default("etc"),
  /** 사장님이 배너에 넣고 싶다고 한 것 (분석의 design.feature, 영어). 있으면 소품 자리에 그려 넣는다 */
  feature: z.string().trim().max(200).default(""),
  ticket: z.string().max(40).optional(),
  auto: z.boolean().default(false),
});

const PER_IP_PER_DAY = 40;
const GLOBAL_PER_DAY = 800;
const DAY = 24 * 60 * 60;

export const maxDuration = 240;

export async function POST(request: Request) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  try {
    user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "사진 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`autofinish:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("autofinish:global", GLOBAL_PER_DAY, DAY)]);
    if (!perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 써 주세요.");

    charge = await chargeCredits(user, "finish", body.ticket, { ticketOnly: body.auto });
    const t0 = Date.now();
    const out = await finishRender({ image: body.image, texts: body.texts, aspect: body.aspect, style: body.style, industry: INDUSTRY[body.industry] ?? INDUSTRY.etc, feature: body.feature });
    await recordTime("finish", Date.now() - t0);
    return NextResponse.json({ ok: true, image: out.image, ...creditsForResponse(charge) });
  } catch (err) {
    // 그리지 못했으면 뺀 크레딧·쓴 쿠폰을 돌려준다
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof FinishError) {
      const msg = err.kind === "text" ? "글자가 정확하게 나오지 않아 완성하지 못했어요. 다시 시도해 주세요." : `완성하지 못했어요. 잠시 후 다시 시도해 주세요.${errorNote("auto/finish", err.code)}`;
      return jsonError(502, "internal_error", msg);
    }
    return handleRouteError(err);
  }
}
