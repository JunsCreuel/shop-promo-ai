import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { HttpError, handleRouteError } from "@/lib/http";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { listClients } from "@/lib/clients/store";
import { agentMode } from "@/lib/agent/flag";
import { dailyCheck } from "@/lib/agent/brain";
import { liveDeps } from "@/lib/agent/deps";

/**
 * POST /api/cron/agent-daily — 하루 한 번, 사장님이 연결된 가게마다 두뇌에게 "먼저 알릴 일이 있는지" 묻는다.
 * PROMO_AGENT=on 일 때만 동작 (그 밖에는 404). 부르는 쪽은 Authorization: Bearer CRON_SECRET.
 * 아직 어디에도 예약되어 있지 않다. 제안은 가게 대화 기록(agentTurns)에만 남고, 알림 보내기는 아직 연결 안 함.
 * 한 번에 최대 MAX_SHOPS 가게 · 전체 원가 MAX_WON 원에서 멈춘다.
 */
const MAX_SHOPS = 50;
const MAX_WON = 5000;
export const maxDuration = 300;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return false;
  const got = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function POST(request: Request) {
  try {
    if (agentMode() !== "on") throw new HttpError(404, "not_found", "없는 주소예요.");
    if (!authorized(request)) throw new HttpError(401, "unauthorized", "확인되지 않은 요청이에요.");
    const shops = (await listClients()).filter((c) => c.ownerUid).slice(0, MAX_SHOPS);
    let spent = 0;
    let checked = 0;
    let suggested = 0;
    for (const c of shops) {
      if (spent >= MAX_WON) break;
      // 가게마다 계량기를 따로 둔다 (한 가게 실행 상한은 loop.ts DEFAULT_LIMITS)
      const meter = newMeter();
      try {
        const said = await withMeter(meter, () => dailyCheck(liveDeps(meter, "owner"), c));
        checked += 1;
        if (said) suggested += 1;
        await recordCost(null, "talk", meter, "ok");
      } catch (e) {
        console.warn("[agent-daily] 가게 확인 실패", e instanceof Error ? e.constructor.name : "error");
        await recordCost(null, "talk", meter, "err");
      }
      spent += meterSummary(meter).won;
    }
    return NextResponse.json({ ok: true, checked, suggested, won: spent });
  } catch (err) {
    return handleRouteError(err);
  }
}
