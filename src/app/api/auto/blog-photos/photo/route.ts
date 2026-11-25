import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { chargeCredits, creditsForResponse, getCreditStatus, refundCredits, type Charge } from "@/lib/credits/credits";
import { blogPhotosAllowed, perkLockedMessage } from "@/lib/credits/plans";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { errorNote } from "@/lib/errorRef";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { generateBlogPhoto, isImageConfigured } from "@/lib/auto/imageGen";
import { verifyScene } from "@/lib/auto/blogPhotos";

/**
 * POST /api/auto/blog-photos/photo — 블로그 사진 한 장 (2026-11-20 P-035).
 * 서버가 고르고 서명한 장면만 그린다. 블로그 사진 쿠폰으로 6장까지 무료, 그 뒤 한 장 50 (blogPhoto). 실패하면 돌려준다.
 * 악용 막기: 같은 IP 하루 150장, 사이트 전체 하루 5000장.
 */
const bodySchema = z.object({
  scene: z.string().trim().min(1).max(400),
  sig: z.string().max(100),
  ticket: z.string().max(60).optional(),
});

const PER_IP_PER_DAY = 150;
const GLOBAL_PER_DAY = 5000;
const DAY = 24 * 60 * 60;

export const maxDuration = 120;

export async function POST(request: Request) {
  let charge: Charge | null = null;
  const user = await requireApiUser().catch((e) => e as Error);
  try {
    if (user instanceof Error) throw user;
    const body = await readJson(request, bodySchema);
    if (!verifyScene(body.scene, body.sig)) throw new HttpError(400, "invalid_request", "사진 자리를 다시 만들어 주세요.");
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "사진 기능이 아직 연결되지 않았어요.");
    const status = await getCreditStatus(user);
    if (!status.unlimited && !blogPhotosAllowed(status.plan)) throw new HttpError(403, "forbidden", perkLockedMessage("blogPhotos"));
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`blogphoto:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("blogphoto:global", GLOBAL_PER_DAY, DAY)]);
    if (!perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 그릴 수 있는 블로그 사진을 다 그렸어요. 내일 다시 해 주세요.");

    charge = await chargeCredits(user, "blogPhoto", body.ticket);
    const photo = await generateBlogPhoto(body.scene);
    return NextResponse.json({ ok: true, image: photo.dataUrl, free: charge.credits === 0, ...creditsForResponse(charge) });
  } catch (err) {
    if (charge && !(user instanceof Error)) await refundCredits(user, charge);
    if (err instanceof HttpError) return handleRouteError(err);
    const code = String((err as { status?: unknown; code?: unknown }).code ?? (err as { status?: unknown }).status ?? "api");
    return handleRouteError(new HttpError(502, "internal_error", `사진을 그리지 못했어요. 쓴 횟수는 돌려드렸어요.${errorNote("auto/blog-photos/photo", code)}`));
  }
}
