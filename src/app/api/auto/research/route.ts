import { NextResponse } from "next/server";
import { errorNote } from "@/lib/errorRef";
import { requireApiUser } from "@/lib/auth/guards";
import {
  chargeCredits,
  creditsForResponse,
  getCreditStatus,
  refundCredits,
  type Charge,
} from "@/lib/credits/credits";
import { perkLockedMessage, researchAllowed } from "@/lib/credits/plans";
import type { SessionUser } from "@/lib/types";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { ResearchError, researchMarket } from "@/lib/auto/research";

/**
 * POST /api/auto/research — 시장 조사: 요청 문장에 "평균 가격·주변 시세·다른 가게 참고"가 있으면 화면이 먼저 부른다.
 * 프로·울트라·관리자만(lib/credits/plans.ts perks), 200크레딧. 악용 막기: 같은 IP 하루 30번, 사이트 전체 하루 600번.
 */

const str = (max: number) => z.string().max(max).default("");
const bodySchema = z.object({
  question: z.string().trim().min(1).max(500),
  shop: z
    .object({ name: str(60), category: str(60), address: str(120) })
    .default({ name: "", category: "", address: "" }),
});

const PER_IP_PER_DAY = 30;
const GLOBAL_PER_DAY = 600;
const DAY = 24 * 60 * 60;

export const maxDuration = 120;

export async function POST(request: Request) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  try {
    user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured())
      return jsonError(503, "not_implemented", "시장 조사 기능이 아직 연결되지 않았어요.");
    const status = await getCreditStatus(user);
    if (!status.unlimited && !researchAllowed(status.plan))
      throw new HttpError(403, "forbidden", perkLockedMessage("research"));
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autoresearch:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autoresearch:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 시장 조사 횟수를 다 썼어요. 내일 다시 써 주세요.",
      );

    charge = await chargeCredits(user, "research");
    const research = await researchMarket(body);
    return NextResponse.json({ ok: true, research, ...creditsForResponse(charge) });
  } catch (err) {
    // 조사가 실패하면 뺀 크레딧을 돌려준다
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof ResearchError) {
      return jsonError(
        502,
        "internal_error",
        err.kind === "refusal"
          ? "이 요청으로는 조사할 수 없어요."
          : `시장 조사를 마치지 못했어요.${errorNote("auto/research", err.code)}`,
      );
    }
    return handleRouteError(err);
  }
}
