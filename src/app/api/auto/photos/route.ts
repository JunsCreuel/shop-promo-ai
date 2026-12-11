import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { refundPhotoSet, spendPhotoSet } from "@/lib/credits/credits";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { PHOTO_INDUSTRIES, renderPhotos } from "@/lib/auto/photoFirst";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { getTaste } from "@/lib/taste/store";
import { tasteGround } from "@/lib/taste/tasteDraw";
import { EMPTY_TASTE } from "@/lib/taste/tastes";
import { recordCost } from "@/lib/admin/usage";
import { loadTicketPhotos, saveTicketPhotos } from "@/lib/auto/ticketPhotos";
import { WISH_MAX } from "@/components/auto-banner/wish";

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
  // 사진 먼저는 가게(음식점 · 카페) 크기만 — 웹배너 띠 21:9 는 받지 않음 (P-027)
  aspect: z.enum(["1:1", "4:5", "3:4", "16:9", "9:16"]),
  /** 디자인 요청 (배경 · 빛 · 분위기만 사진에) */
  wish: z.string().trim().max(WISH_MAX).default(""),
});

export const maxDuration = 120;

export async function POST(request: Request) {
  const meter = newMeter();
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured())
      return jsonError(503, "not_implemented", "그림 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const limit = await rateLimit(`autophotos:ip:${ip}`, PER_IP_PER_DAY, DAY);
    if (!limit.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 만들 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.",
      );
    const set = await spendPhotoSet(user, body.ticket);
    if (!set.ok) {
      // P-008 R2 이어서 하기: 이 쿠폰으로 이미 그린 사진이 있으면 그대로 돌려준다 (다시 그리지 않음·사진 한 벌 또 쓰지 않음)
      const saved = await loadTicketPhotos(user.uid, body.ticket).catch(() => null);
      if (saved) return NextResponse.json({ ok: true, photos: saved, resumed: true });
      return NextResponse.json({ ok: false, code: "no_ticket" }, { status: 409 });
    }
    const ground = tasteGround((await getTaste(user).catch(() => EMPTY_TASTE)).picks);
    const photos = await withMeter(meter, () =>
      renderPhotos(body.industryId, body.subject, body.aspect, ground, body.wish),
    );
    const ok = photos.some(Boolean);
    await recordCost(user, "full", meter, ok ? "ok" : "fail", "photos");
    if (!ok) {
      await refundPhotoSet(set.ticket);
      throw new HttpError(502, "internal_error", "사진을 만들지 못했어요.");
    }
    // 새로고침·나갔다 와도 같은 사진을 다시 고를 수 있게 쿠폰에 저장 (못 해도 사진은 준다)
    if (set.ticket)
      await saveTicketPhotos(user.uid, set.ticket, photos).catch((e) =>
        console.warn(
          "[auto/photos] 쿠폰에 사진 저장 못 함",
          e instanceof Error ? e.message.slice(0, 80) : "",
        ),
      );
    return NextResponse.json({ ok: true, photos });
  } catch (err) {
    return handleRouteError(err);
  }
}
