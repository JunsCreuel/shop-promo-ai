import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { recordTime, recordUsage } from "@/lib/admin/usage";
import { isAiConfigured } from "@/lib/auto/analyze";
import { feedTexts } from "@/lib/event/feedImage";
import { FEED_RENDER_MODEL, renderFeedImage } from "@/lib/event/feedRender";
import { PROMPTS } from "@/lib/event/prompts";
import { EVENT_ID_RE, getEventForUser, saveImageRecord } from "@/lib/event/store";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";

/**
 * POST /api/event/image — ③-2 피드 이미지 마무리 렌더 (lib/event/feedRender.ts).
 * body: { eventId, image(밑그림 PNG data URL) }. 그림에 들어가야 할 글은 화면이 보낸 값을 믿지 않고
 * 저장된 행사(facts)와 세트 기획 결과(imageHeadline)로 서버가 다시 만든다.
 * 크레딧 차감 없음 (세트 기획과 같은 결정), 1인 하루 10번 · 관리자 50 · 전체 300. 매번 원가·시간을 images/ 에 남긴다.
 */

const bodySchema = z.object({
  eventId: z.string().regex(EVENT_ID_RE),
  image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/),
});

const PER_USER_PER_DAY = 10;
const PER_MANAGER_PER_DAY = 50;
const GLOBAL_PER_DAY = 300;
const DAY = 24 * 60 * 60;

export const maxDuration = 240;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured() || !process.env.FAL_KEY) return jsonError(503, "not_implemented", "이미지 마무리가 아직 연결되지 않았어요.");

    const found = await getEventForUser(user.uid, body.eventId);
    if (!found) throw new HttpError(404, "not_found", "행사를 찾을 수 없어요. 다시 저장해 주세요.");
    const headline = found.event.plan?.ig_feed?.imageHeadline;
    if (typeof headline !== "string" || !headline.trim()) throw new HttpError(409, "invalid_request", "세트를 먼저 만들어 주세요.");

    const limit = user.role === "manager" ? PER_MANAGER_PER_DAY : PER_USER_PER_DAY;
    const [mine, all] = await Promise.all([rateLimit(`eventimage:uid:${user.uid}`, limit, DAY), rateLimit("eventimage:global", GLOBAL_PER_DAY, DAY)]);
    if (!mine.ok || !all.ok) throw new HttpError(429, "quota_exceeded", `이미지 마무리는 하루 ${limit}번까지예요. 내일 다시 시도해 주세요.`);

    const { store, event, storeId } = found;
    const texts = feedTexts(event.facts, headline);
    const run = await renderFeedImage({ image: body.image, texts, language: store.language });

    await saveImageRecord(storeId, body.eventId, {
      ok: run.ok,
      reason: run.ok ? "ok" : run.reason,
      tries: run.tries,
      checked: run.ok ? run.checked : true,
      detail: run.ok ? null : run.detail,
      costUsd: run.costUsd,
      ms: run.ms,
      promptVersion: PROMPTS[store.language].FEED_IMAGE_PROMPT_VERSION,
      model: FEED_RENDER_MODEL,
      by: user.uid,
      at: new Date().toISOString(),
    }).catch((e) => console.warn("[event/image] 기록 실패", e instanceof Error ? e.message : ""));
    await Promise.all([recordUsage(user, "eventImage"), recordTime("eventImage", run.ms)]);

    if (!run.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: "internal_error",
          message: "이미지를 마무리하지 못했어요.",
          ...(user.role === "manager" ? { reason: run.reason, detail: run.detail } : {}),
        },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true, image: run.image, ms: run.ms, tries: run.tries });
  } catch (err) {
    return handleRouteError(err);
  }
}
