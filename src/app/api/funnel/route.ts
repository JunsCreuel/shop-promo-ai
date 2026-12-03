import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { trimAllMembersDaily } from "@/lib/designs/designs";
import { handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { recordFunnel } from "@/lib/admin/usage";
import { ANON_STEPS, CLIENT_STEPS } from "@/lib/admin/funnelSteps";

/**
 * POST /api/funnel { step } — 화면이 퍼널 한 단계를 알린다 (2026-11-17, AGENT_SYNC P-004).
 * 첫 화면·로그인 화면·요금제 화면은 로그인 없이도 받는다 (횟수만). 만들기 화면·시안 고름·다운로드는 로그인한 사람만 (사람 수).
 * 쿠키를 새로 심지 않는다. 같은 IP 하루 300번까지 (넘으면 조용히 버림). 다른 사이트에서 보낸 요청은 readJson 이 막는다.
 * 기록이 안 돼도 화면은 신경 쓰지 않는다 (항상 204).
 * 화면이 답을 기다리지 않는 신호라, 하루 첫 신호 때 보관 기간이 지난 디자인도 지운다 (trimAllMembersDaily).
 */
const bodySchema = z.object({ step: z.enum(CLIENT_STEPS) });
const DAY = 24 * 60 * 60;

export async function POST(request: Request) {
  try {
    const { step } = await readJson(request, bodySchema);
    const user = await getSessionUser();
    if (!user && !ANON_STEPS.includes(step)) return jsonError(401, "unauthorized", "로그인이 필요해요.");
    // 횟수 확인이 늦으면(저장소 문제) 기다리지 않고 기록한다 (기록도 2초 제한)
    const limit = await Promise.race([
      rateLimit(`funnel:ip:${clientIpFrom(request.headers)}`, 300, DAY).catch(() => ({ ok: true })),
      new Promise<{ ok: boolean }>((ok) => setTimeout(() => ok({ ok: true }), 2000)),
    ]);
    if (limit.ok) await recordFunnel(step, user);
    await trimAllMembersDaily().catch((e) => console.error("[funnel] 지난 디자인 지우기", e instanceof Error ? e.message.slice(0, 200) : ""));
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleRouteError(err);
  }
}
