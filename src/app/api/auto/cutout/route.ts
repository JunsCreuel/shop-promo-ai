import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured, removeBackground } from "@/lib/auto/imageGen";

/**
 * POST /api/auto/cutout — 사장님이 직접 넣은 사진에서 주인공만 오린 누끼 (트렌디 배치에 넣으려고).
 * AI 사진을 새로 만들지 않으므로 크레딧은 쓰지 않는다 (누끼 원가 $0.018/장). 악용 막기: 같은 IP 하루 40장, 사이트 전체 하루 800장.
 * 사진은 누끼를 만드는 데만 쓰고 저장하지 않는다.
 */

const IMAGE_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const bodySchema = z.object({ image: z.string().max(6_000_000).regex(IMAGE_RE) });

const PER_IP_PER_DAY = 40;
const GLOBAL_PER_DAY = 800;
const DAY = 24 * 60 * 60;

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured())
      return jsonError(503, "not_implemented", "누끼 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autocut:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autocut:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 누끼 횟수를 다 썼어요. 내일 다시 써 주세요.",
      );
    const cutout = await removeBackground(body.image);
    return NextResponse.json({ ok: true, cutout });
  } catch (err) {
    return handleRouteError(err);
  }
}
