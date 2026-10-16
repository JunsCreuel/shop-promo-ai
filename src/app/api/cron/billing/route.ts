import { NextResponse } from "next/server";
import { isAuthorizedCronRequest, runBillingCron } from "@/lib/billing/cron";
import { defaultBillingDeps } from "@/lib/billing/deps";
import { billingLog } from "@/lib/billing/log";
import { getCronSecret } from "@/lib/env";
import { handleRouteError, jsonError } from "@/lib/http";

/**
 * GET·POST /api/cron/billing — 매일(또는 매시간) 도는 정기결제 작업.
 * Authorization: Bearer {CRON_SECRET} 가 맞아야 한다 (Vercel Cron 은 이 헤더를 자동으로 붙인다).
 * 몇 번을 불러도 안전하다 (src/lib/billing/cron.ts). 응답에는 건수만 있다.
 */

// 토스 자동결제 승인은 한 건에 최대 60초 → 넉넉히 (호스팅이 허락하는 만큼)
export const maxDuration = 300;

async function handle(request: Request) {
  const secret = getCronSecret();
  if (!secret) {
    billingLog("error", "cron.no_secret", { detail: "CRON_SECRET 이 설정되지 않아 예약 작업을 거절함" });
    return jsonError(503, "not_implemented", "예약 작업이 설정되지 않았어요.");
  }
  if (!isAuthorizedCronRequest(request.headers.get("authorization"), secret)) {
    return jsonError(401, "unauthorized", "권한이 없어요.");
  }
  try {
    const summary = await runBillingCron(defaultBillingDeps());
    return NextResponse.json({ ok: true, summary }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleRouteError(err);
  }
}

export const GET = handle;
export const POST = handle;
