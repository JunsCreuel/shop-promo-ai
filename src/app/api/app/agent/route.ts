import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";
import { APP_MSG_MAX } from "@/lib/clients/app";
import { appCaller } from "@/lib/app/device";
import { agentAllowed, agentMode } from "@/lib/agent/flag";
import { askBrain } from "@/lib/agent/brain";
import { liveDeps } from "@/lib/agent/deps";

/**
 * POST /api/app/agent { text } — 새 두뇌에게 말하기 (PROMO_AGENT 가 꺼져 있으면 없는 주소 = 404, 기본은 관리자만).
 * 두뇌가 도구를 부르며 처리하고 답한다. 확인이 필요한 일은 actions 로 돌아오고, 사장님이 /api/app/agent/confirm 으로 누른다.
 * 지금 앱 대화(/api/app/chat)와 기록이 따로다 — 화면은 아직 이 주소를 부르지 않는다.
 * 제한은 앱 대화와 같은 통: 사장님 하루 100번 · 사이트 전체 하루 3,000번 (담당자는 제한 없음).
 */
const DAY = 24 * 60 * 60;
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const { user, client } = await appCaller(request);
    if (!agentAllowed(user.role, agentMode())) throw new HttpError(404, "not_found", "없는 주소예요.");
    const { text } = await readJson(request, z.object({ text: z.string().trim().min(1).max(APP_MSG_MAX) }));
    if (user.role !== "manager") {
      const [mine, all] = await Promise.all([rateLimit(`talk:user:${user.uid}`, 100, DAY), rateLimit("understand:global", 3000, DAY)]);
      if (!mine.ok || !all.ok) throw new HttpError(429, "quota_exceeded", "오늘은 대화를 더 할 수 없어요. 내일 다시 말씀해 주세요.");
    }
    const meter = newMeter();
    try {
      const out = await withMeter(meter, () => askBrain(liveDeps(meter, user.role), client, text));
      await recordCost(user, "talk", meter, "ok");
      return NextResponse.json({ ok: true, reply: out.reply, actions: out.actions.map((a) => ({ id: a.id, summary: a.summary })) });
    } catch (e) {
      await recordCost(user, "talk", meter, "err");
      throw e;
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
