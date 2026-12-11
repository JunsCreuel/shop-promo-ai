import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { chargeCredits, creditsForResponse, getCreditStatus } from "@/lib/credits/credits";
import { trialLocked, trialLockedMessage } from "@/lib/credits/trialLock";
import { HttpError, handleRouteError } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { COUPON_OPEN } from "@/components/auto-banner/productRules";

/**
 * POST /api/auto/coupon — 쿠폰 다운로드 크레딧 (2026-11-22). 쿠폰은 화면이 그리므로 서버는 크레딧만 쓴다 (원가 없음).
 * 같은 쿠폰은 화면이 처음 다운로드 때 한 번만 부른다. 닫혀 있으면(COUPON_OPEN false) 관리자만.
 * 악용 막기: 같은 IP 하루 100번, 사이트 전체 하루 5000번.
 */
const DAY = 24 * 60 * 60;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    if (!COUPON_OPEN && user.role !== "manager")
      throw new HttpError(403, "forbidden", "쿠폰은 곧 열려요.");
    // P-008 R1: 무료 체험은 홍보물 하나 — 쿠폰 다운로드가 체험 몫을 먹지 않게 막는다
    if (trialLocked(await getCreditStatus(user)))
      throw new HttpError(403, "plan_not_allowed", trialLockedMessage("쿠폰"));
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autocoupon:ip:${ip}`, 100, DAY),
      rateLimit("autocoupon:global", 5000, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.",
      );
    const charge = await chargeCredits(user, "coupon");
    return NextResponse.json({ ok: true, ...creditsForResponse(charge) });
  } catch (err) {
    return handleRouteError(err);
  }
}
