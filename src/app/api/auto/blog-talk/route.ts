import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { getCreditStatus } from "@/lib/credits/credits";
import { BLOG_OPEN } from "@/components/auto-banner/productRules";
import { BLOG_PHOTOS_MAX } from "@/components/blog/blogPost";
import { blogPostSchema, talkBlog } from "@/lib/auto/blogAgent";
import { CardTalkError } from "@/lib/auto/cardNewsAgent";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost, recordUsage } from "@/lib/admin/usage";

/**
 * POST /api/auto/blog-talk — 블로그 대화 (2026-12-04, lib/auto/blogAgent.ts). 글 AI 한 번, 이용 횟수는 쓰지 않음.
 * BLOG_OPEN 이 닫힌 동안 관리자 · 무제한만. 같은 IP 하루 150번 · 전체 하루 3000번.
 */
const bodySchema = z.object({
  talk: z
    .array(z.object({ who: z.enum(["me", "promo"]), text: z.string().trim().min(1).max(1500) }))
    .min(1)
    .max(40),
  post: blogPostSchema.nullable().default(null),
  // 올린 사진을 긴 변 448 JPEG 로 줄인 것 (무엇이 보이는지 알아보는 데만 씀)
  photos: z
    .array(
      z
        .string()
        .regex(/^[A-Za-z0-9+/=]+$/)
        .max(200_000),
    )
    .max(BLOG_PHOTOS_MAX)
    .default([]),
});

const DAY = 24 * 60 * 60;
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!BLOG_OPEN && user.role !== "manager" && !(await getCreditStatus(user)).unlimited)
      throw new HttpError(403, "plan_not_allowed", "블로그 글은 준비 중이에요.");
    if (!isAiConfigured())
      return jsonError(503, "not_implemented", "블로그 글 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`blogtalk:ip:${ip}`, 150, DAY),
      rateLimit("blogtalk:global", 3000, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 써 주세요.",
      );
    await recordUsage(user, "blog-talk");
    const meter = newMeter();
    const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    try {
      const out = await withMeter(meter, () => talkBlog({ ...body, today }));
      await recordCost(user, "talk", meter, "ok");
      return NextResponse.json({
        ok: true,
        ...out,
        ...(user.role === "manager" ? { cost: meterSummary(meter) } : {}),
      });
    } catch (e) {
      await recordCost(user, "talk", meter, "err");
      throw e;
    }
  } catch (err) {
    if (err instanceof CardTalkError)
      return jsonError(
        502,
        "internal_error",
        err.kind === "refusal"
          ? "이 내용으로는 쓸 수 없어요. 다르게 말해 주세요."
          : "답을 만들지 못했어요. 다시 보내 주세요.",
      );
    return handleRouteError(err);
  }
}
