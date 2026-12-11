import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";
import { appCaller } from "@/lib/app/device";
import { agentAllowed, agentMode } from "@/lib/agent/flag";
import { confirmAction } from "@/lib/agent/brain";
import { liveDeps } from "@/lib/agent/deps";

/**
 * POST /api/app/agent/confirm { actionId, ok } — 두뇌가 올린 확인 카드에 사장님이 답한다.
 * ok=true 면 그 일을 한 번만 실행한다 (모델을 다시 부르지 않음). 이미 답한 카드는 409.
 */
// 시안 바로 만들기는 이 요청 안에서 그린다 (그림 주소 /api/auto/full 과 같은 시간)
export const maxDuration = 240;

export async function POST(request: Request) {
  try {
    const { user, client } = await appCaller(request);
    if (!agentAllowed(user.role, agentMode())) throw new HttpError(404, "not_found", "없는 주소예요.");
    const { actionId, ok } = await readJson(request, z.object({ actionId: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/), ok: z.boolean() }));
    const limit = await rateLimit(`agent-confirm:user:${user.uid}`, 100, 24 * 60 * 60);
    if (!limit.ok) throw new HttpError(429, "quota_exceeded", "오늘은 더 할 수 없어요. 내일 다시 눌러 주세요.");
    const meter = newMeter();
    const out = await withMeter(meter, () => confirmAction(liveDeps(meter, user.role), client, actionId, ok));
    // 실행한 도구가 원가를 쓴 경우 (예: 시세 조사) 같은 대화 통에 적는다
    await recordCost(user, "talk", meter, out?.action.status === "failed" ? "err" : "ok");
    if (!out) throw new HttpError(409, "conflict", "이미 답한 카드예요.");
    return NextResponse.json({ ok: true, status: out.action.status, reply: out.reply });
  } catch (err) {
    return handleRouteError(err);
  }
}
