import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";
import { APP_MSG_MAX, appOpen } from "@/lib/clients/app";
import { addMessage, listMessages } from "@/lib/clients/store";
import { appClient } from "@/lib/app/whose";
import { managerReply } from "@/lib/app/managerTalk";

/**
 * POST /api/app/chat { text } — 사장님 앱 대화. 사장님 말을 남기고 PROMO 매니저 답을 남겨 둘 다 돌려준다 (글 AI 한 번 약 1~3원).
 * 사장님 = 계정 하루 100번 · 사이트 전체는 만들기 대화와 같은 하루 3,000번 통. 글 AI 가 안 되면 담당자가 확인한다는 답.
 */
const FALLBACK = "말씀 잘 받았어요. 담당자가 확인하고 이 대화에서 답드릴게요.";
const DAY = 24 * 60 * 60;
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
    if (!appOpen(new Date(), user.role)) throw new HttpError(403, "forbidden", "아직 열지 않았어요.");
    const { text } = await readJson(request, z.object({ text: z.string().trim().min(1).max(APP_MSG_MAX) }));
    const client = await appClient(user);
    if (!client) throw new HttpError(404, "not_found", "연결된 가게가 없어요.");
    if (user.role !== "manager") {
      const [mine, all] = await Promise.all([rateLimit(`talk:user:${user.uid}`, 100, DAY), rateLimit("understand:global", 3000, DAY)]);
      if (!mine.ok || !all.ok) throw new HttpError(429, "quota_exceeded", "오늘은 대화를 더 할 수 없어요. 내일 다시 말씀해 주세요.");
    }
    const history = await listMessages(client.id, 24);
    const said = await addMessage(client.id, "owner", text);
    let answer = { reply: "", request: false };
    if (isAiConfigured()) {
      const meter = newMeter();
      try {
        answer = await withMeter(meter, () => managerReply(client, history, text));
        await recordCost(user, "talk", meter, "ok");
      } catch (e) {
        console.warn("[app-talk] 답 실패", e instanceof Error ? e.constructor.name : "error");
        await recordCost(user, "talk", meter, "err");
      }
    }
    const reply = await addMessage(client.id, "promo", answer.reply || FALLBACK, answer.request);
    return NextResponse.json({ ok: true, messages: [said, reply] });
  } catch (err) {
    return handleRouteError(err);
  }
}
