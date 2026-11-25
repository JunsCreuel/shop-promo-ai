import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { refundPhotoSet, spendPhotoSet } from "@/lib/credits/credits";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { FULL_ASPECTS } from "@/lib/auto/fullRender";
import { PHOTO_INDUSTRIES, renderPhotos } from "@/lib/auto/photoFirst";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";

/**
 * POST /api/auto/photos — 사진 먼저 (2026-11-25): 글자 없는 음식·음료 사진 2장. 새 홍보물 쿠폰의 사진 한 벌로 (650크레딧 안, 따로 빼지 않음).
 * 쿠폰이 없거나 다 썼으면 409 → 화면은 사진 없이 이어 간다. 두 장 다 실패하면 사진 한 벌을 쿠폰에 돌려준다.
 */
const PER_IP_PER_DAY = 40;
const DAY = 24 * 60 * 60;

const bodySchema = z.object({
  ticket: z.string().max(60).optional(),
  industryId: z.enum(PHOTO_INDUSTRIES),
  /** 분석이 정한 주인공 설명 (그릴 것, 글자 아님) */
  subject: z.string().trim().max(200).default(""),
  aspect: z.enum(FULL_ASPECTS),
});

export const maxDuration = 120;

export async function POST(request: Request) {
  const meter = newMeter();
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "그림 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const limit = await rateLimit(`autophotos:ip:${ip}`, PER_IP_PER_DAY, DAY);
    if (!limit.ok) throw new HttpError(429, "quota_exceeded", "오늘 만들 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.");
    const set = await spendPhotoSet(user, body.ticket);
    if (!set.ok) return NextResponse.json({ ok: false, code: "no_ticket" }, { status: 409 });
    const photos = await withMeter(meter, () => renderPhotos(body.industryId, body.subject, body.aspect));
    const ok = photos.some(Boolean);
    await recordCost(user, "full", meter, ok ? "ok" : "fail", "photos");
    if (!ok) {
      await refundPhotoSet(set.ticket);
      throw new HttpError(502, "internal_error", "사진을 만들지 못했어요.");
    }
    return NextResponse.json({ ok: true, photos });
  } catch (err) {
    return handleRouteError(err);
  }
}
