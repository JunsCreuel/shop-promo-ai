import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";
import { PLAN_ID, monthKey } from "@/lib/clients/plan";
import {
  addMessage,
  getPlan,
  listMessages,
  logWork,
  savePlan,
  setPlanStatus,
} from "@/lib/clients/store";
import { appCaller } from "@/lib/app/device";
import { makePlan } from "@/lib/app/planMaker";

/**
 * 사장님 앱 홍보 달력.
 * POST {} = 이번 달 제안 받기 (이미 있으면 그대로, 글 AI 한 번 약 2~4원, 가게마다 하루 5번)
 * PATCH { id, status } = 좋아요(approved) · 다음에(skipped). 좋아요는 대화에 제작 요청으로 남는다 (담당자가 봄)
 */
const DAY = 24 * 60 * 60;
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    await readJson(request, z.object({}));
    const { user, client } = await appCaller(request);
    const month = monthKey(new Date());
    const have = await getPlan(client.id, month);
    if (have?.items.length) return NextResponse.json({ ok: true, plan: have });
    if (!isAiConfigured())
      throw new HttpError(500, "internal_error", "지금은 제안을 만들 수 없어요.");
    const [mine, all] = await Promise.all([
      rateLimit(`plan:client:${client.id}`, 5, DAY),
      rateLimit("understand:global", 3000, DAY),
    ]);
    if (!mine.ok || !all.ok)
      throw new HttpError(429, "quota_exceeded", "오늘은 제안을 더 만들 수 없어요.");
    const meter = newMeter();
    try {
      const items = await withMeter(meter, async () =>
        makePlan(client, await listMessages(client.id, 30), new Date()),
      );
      await recordCost(user, "talk", meter, "ok");
      if (!items.length)
        throw new HttpError(500, "internal_error", "제안을 만들지 못했어요. 다시 시도해 주세요.");
      const saved = await savePlan(client.id, month, items);
      await logWork(client.id, "plan");
      return NextResponse.json({ ok: true, plan: saved });
    } catch (e) {
      if (e instanceof HttpError) throw e;
      await recordCost(user, "talk", meter, "err");
      throw new HttpError(500, "internal_error", "제안을 만들지 못했어요. 다시 시도해 주세요.");
    }
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { id, status } = await readJson(
      request,
      z.object({
        id: z.string().regex(PLAN_ID),
        status: z.enum(["approved", "skipped", "suggested"]),
      }),
    );
    const { client } = await appCaller(request);
    const item = await setPlanStatus(client.id, monthKey(new Date()), id, status);
    if (!item) throw new HttpError(404, "not_found", "제안을 찾을 수 없어요.");
    const messages =
      status === "approved"
        ? [
            await addMessage(
              client.id,
              "owner",
              `홍보 달력: ${item.when} ${item.title} (${item.kind}) 진행해 주세요.`,
              true,
            ),
            await addMessage(
              client.id,
              "promo",
              `${item.title} ${item.kind} 제작을 시작할게요. 시안이 준비되면 이 대화에서 확인을 요청드릴게요.`,
            ),
          ]
        : [];
    return NextResponse.json({ ok: true, item, messages });
  } catch (err) {
    return handleRouteError(err);
  }
}
