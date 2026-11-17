import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { EVENT_ID_RE, getEventForUser } from "@/lib/event/store";
import { HttpError, assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { showcaseText } from "@/lib/showcase/card";
import { addShowcase, listShowcase, toCardJpeg } from "@/lib/showcase/store";

/**
 * 첫 화면 예시 띠 관리 (관리자만, 2026-11-17).
 * GET  — 올린 예시 전부 (숨긴 것 포함)
 * POST — { eventId, image } : 관리자 본인 가게의 행사 세트를 예시로 올림. 글은 저장된 세트 기획 결과에서 서버가 꺼내고,
 *        그림은 화면이 받은 마무리 이미지(JPEG)를 카드 크기로 줄여 public/showcase/ 에 저장.
 */

const bodySchema = z.object({
  eventId: z.string().regex(EVENT_ID_RE),
  image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/),
});
const DAY = 24 * 60 * 60;

export async function GET() {
  try {
    await requireApiUser("manager");
    return NextResponse.json({ ok: true, items: await listShowcase() });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser("manager");
    const body = await readJson(request, bodySchema);
    const limit = await rateLimit("showcase:global", 100, DAY);
    if (!limit.ok) throw new HttpError(429, "quota_exceeded", "예시는 하루 100번까지 올릴 수 있어요.");

    const found = await getEventForUser(user.uid, body.eventId);
    if (!found) throw new HttpError(404, "not_found", "행사를 찾을 수 없어요.");
    const text = showcaseText(found.event.plan as Record<string, Record<string, unknown>> | undefined);
    if (!text) throw new HttpError(409, "invalid_request", "세트를 먼저 만들어 주세요.");
    const jpeg = await toCardJpeg(Buffer.from(body.image.slice(body.image.indexOf(",") + 1), "base64"));
    if (!jpeg) throw new HttpError(400, "invalid_request", "그림을 읽지 못했어요.");

    const item = await addShowcase({
      jpeg,
      text,
      storeName: found.store.name,
      area: found.store.area,
      by: user.uid,
      storeId: found.storeId,
      eventId: body.eventId,
    });
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleRouteError(err);
  }
}
