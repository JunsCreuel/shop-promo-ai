import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { EVENT_ID_RE, getEventForUser } from "@/lib/event/store";
import { HttpError, assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { showcaseText } from "@/lib/showcase/card";
import { SHOWCASE_LABELS } from "@/lib/showcase/kinds";
import { addDesignShowcase, addShowcase, listShowcase, toCardJpeg, toDesignJpeg } from "@/lib/showcase/store";
import { INDUSTRIES } from "@/components/auto-banner/brief";

/**
 * 첫 화면 예시 띠 관리 (관리자만, 2026-11-17).
 * GET  — 올린 예시 전부 (숨긴 것 포함)
 * POST — { eventId, image } : 관리자 본인 가게의 행사 세트를 예시로 올림. 글은 저장된 세트 기획 결과에서 서버가 꺼내고,
 *        그림은 화면이 받은 마무리 이미지(JPEG)를 카드 크기로 줄여 public/showcase/ 에 저장.
 * POST — { kind: "design", label, industry, image } : 다운로드한 결과물 그림(배너·포스터·전단·카드뉴스)을 예시로 올림 (/admin/showcase).
 *        첫 화면에는 이쪽만 흐른다. 그림은 자르지 않고 줄여 저장.
 */

const image = z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/);
const setSchema = z.object({ eventId: z.string().regex(EVENT_ID_RE), image });
const designSchema = z.object({
  kind: z.literal("design"),
  label: z.enum(SHOWCASE_LABELS),
  /** 업종 id (만들기 양식과 같은 목록). 비우면 종류만 보인다 */
  industry: z.enum(["", ...INDUSTRIES.map((i) => i.id)] as [string, ...string[]]).default(""),
  image,
});
const bodySchema = z.union([designSchema, setSchema]);
const bytesOf = (dataUrl: string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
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

    if ("kind" in body) {
      const img = await toDesignJpeg(bytesOf(body.image));
      if (!img) throw new HttpError(400, "invalid_request", "그림을 읽지 못했어요.");
      const industry = INDUSTRIES.find((i) => i.id === body.industry)?.label ?? "";
      const item = await addDesignShowcase({ ...img, label: body.label, industry, by: user.uid });
      return NextResponse.json({ ok: true, item });
    }

    const found = await getEventForUser(user.uid, body.eventId);
    if (!found) throw new HttpError(404, "not_found", "행사를 찾을 수 없어요.");
    const text = showcaseText(found.event.plan as Record<string, Record<string, unknown>> | undefined);
    if (!text) throw new HttpError(409, "invalid_request", "세트를 먼저 만들어 주세요.");
    const jpeg = await toCardJpeg(bytesOf(body.image));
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
