import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import {
  chargeCredits,
  creditsForResponse,
  getCreditStatus,
  refundCredits,
  type Charge,
} from "@/lib/credits/credits";
import { blogAllowed, perkLockedMessage } from "@/lib/credits/plans";
import type { SessionUser } from "@/lib/types";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { BLOG_KINDS, BLOG_LENGTHS, BLOG_TONES, BlogError, writeBlog } from "@/lib/auto/blog";

/**
 * POST /api/auto/blog — 네이버 블로그 홍보 글 한 편 (제목 후보·키워드·소제목 단락·사진 자리·가게 정보·해시태그).
 * 프로·관리자만, 200크레딧. 악용 막기: 같은 IP 하루 30번, 사이트 전체 하루 600번.
 */

const bodySchema = z.object({
  text: z.string().trim().min(1).max(2000),
  kind: z.enum(["", ...BLOG_KINDS]).default(""),
  length: z.enum(BLOG_LENGTHS).default("normal"),
  tone: z.enum(BLOG_TONES).default("friendly"),
  keyword: z.string().trim().max(40).default(""),
});

const PER_IP_PER_DAY = 30;
const GLOBAL_PER_DAY = 600;
const DAY = 24 * 60 * 60;

export const maxDuration = 120;

export async function POST(request: Request) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  try {
    user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured())
      return jsonError(503, "not_implemented", "블로그 글 기능이 아직 연결되지 않았어요.");
    const status = await getCreditStatus(user);
    if (!status.unlimited && !blogAllowed(status.plan))
      throw new HttpError(403, "forbidden", perkLockedMessage("blog"));
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autoblog:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autoblog:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 블로그 글 횟수를 다 썼어요. 내일 다시 써 주세요.",
      );

    charge = await chargeCredits(user, "blog");
    const result = await writeBlog(body);
    return NextResponse.json({ ok: true, result, ...creditsForResponse(charge) });
  } catch (err) {
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof BlogError) {
      return jsonError(
        502,
        "internal_error",
        err.kind === "refusal"
          ? "이 내용으로는 쓸 수 없어요. 문장을 바꿔 다시 시도해 주세요."
          : "블로그 글을 쓰지 못했어요. 다시 시도해 주세요.",
      );
    }
    return handleRouteError(err);
  }
}
