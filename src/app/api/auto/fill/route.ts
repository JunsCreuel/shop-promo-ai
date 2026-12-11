import { NextResponse } from "next/server";
import { errorNote } from "@/lib/errorRef";
import { requireApiUser } from "@/lib/auth/guards";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { FillError, fillBrief } from "@/lib/auto/fill";
import { recordUsage } from "@/lib/admin/usage";

/**
 * POST /api/auto/fill — 사진으로 입력 양식 채우기 (크레딧 없음).
 * 사진은 읽기만 하고 저장하지 않는다. 악용 막기: 같은 IP 하루 40번, 사이트 전체 하루 2000번.
 */

const IMAGE_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const bodySchema = z.object({
  text: z.string().max(1600).default(""),
  images: z.array(z.string().max(2_500_000).regex(IMAGE_RE)).min(1).max(4),
});

const PER_IP_PER_DAY = 40;
const GLOBAL_PER_DAY = 2000;
const DAY = 24 * 60 * 60;

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return jsonError(503, "not_implemented", "아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autofill:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autofill:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘은 더 채울 수 없어요. 칸을 직접 채워 주세요.",
      );
    const images = body.images.map((s) => {
      const m = IMAGE_RE.exec(s)!;
      return { mediaType: m[1] as "image/jpeg" | "image/png" | "image/webp", data: m[2] };
    });
    const result = await fillBrief({ text: body.text, images });
    await recordUsage(user, "fill");
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    if (err instanceof FillError)
      return jsonError(
        502,
        "internal_error",
        `사진을 읽지 못했어요. 다시 시도해 주세요.${errorNote("auto/fill", err.message)}`,
      );
    return handleRouteError(err);
  }
}
