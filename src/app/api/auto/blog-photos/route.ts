import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { chargeCredits, creditsForResponse, getCreditStatus, refundCredits, type Charge } from "@/lib/credits/credits";
import { CREDIT_COST, blogPhotosAllowed, perkLockedMessage } from "@/lib/credits/plans";
import { outOfCreditsMessage } from "@/lib/credits/trialGate";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { errorNote } from "@/lib/errorRef";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { BlogPhotosError, planBlogPhotos, signScene } from "@/lib/auto/blogPhotos";
import { BLOG_TEXT_MAX, splitParagraphs } from "@/components/blog-photos/paragraphs";

/**
 * POST /api/auto/blog-photos — 블로그 사진 (2026-11-20 P-035): 블로그 글 → 사진 자리 3~6곳 + 장면.
 * 크레딧 300 (blogPhotos, 유료 요금제), 사진 6장까지 무료로 그리는 쿠폰을 같이 준다. 실패하면 돌려준다. 글은 저장하지 않는다.
 * 정보성 글에서만 만든다: 가게·음식 소개 글이면 422 (크레딧을 빼기 전에 글 종류를 본다).
 * 악용 막기: 같은 IP 하루 30번, 사이트 전체 하루 1000번.
 */
const bodySchema = z.object({ text: z.string().max(BLOG_TEXT_MAX + 200) });

/** 가게·음식 소개 글 (2026-11-20 대표 "음식 글은 보통 사진이 필요 없다, 정보성 글일 때 생성"): 그린 사진은 실제 음식·매장과 달라 오해를 부른다 */
const STORE_POST_MESSAGE = "가게 음식·메뉴를 소개하는 글은 실제 사진을 써 주세요. 사진은 정보성 글에서 만들어요. 크레딧은 쓰지 않았어요.";

const PER_IP_PER_DAY = 30;
const GLOBAL_PER_DAY = 1000;
const DAY = 24 * 60 * 60;

export const maxDuration = 90;

export async function POST(request: Request) {
  let charge: Charge | null = null;
  const user = await requireApiUser().catch((e) => e as Error);
  try {
    if (user instanceof Error) throw user;
    const body = await readJson(request, bodySchema);
    const paragraphs = splitParagraphs(body.text.slice(0, BLOG_TEXT_MAX));
    if (paragraphs.join("").length < 30) throw new HttpError(400, "invalid_request", "블로그 글을 조금 더 넣어 주세요.");
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "사진 기능이 아직 연결되지 않았어요.");
    const status = await getCreditStatus(user);
    if (!status.unlimited && !blogPhotosAllowed(status.plan)) throw new HttpError(403, "forbidden", perkLockedMessage("blogPhotos"));
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`blogphotos:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("blogphotos:global", GLOBAL_PER_DAY, DAY)]);
    if (!perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 쓸 수 있는 블로그 사진 횟수를 다 썼어요. 내일 다시 해 주세요.");

    // 글 종류를 먼저 본다: 가게·음식 소개 글이면 사진을 만들지 않고 크레딧도 쓰지 않는다 (그래서 크레딧은 글을 읽은 뒤에 뺀다, 모자라면 읽기 전에 막음)
    if (!status.unlimited && status.balance < CREDIT_COST.blogPhotos) throw new HttpError(402, "quota_exceeded", outOfCreditsMessage("granted"));
    const plan = await planBlogPhotos(paragraphs);
    if (plan.kind === "store") throw new HttpError(422, "invalid_request", STORE_POST_MESSAGE);
    charge = await chargeCredits(user, "blogPhotos");
    return NextResponse.json({ ok: true, paragraphs, spots: plan.spots.map((s) => ({ ...s, sig: signScene(s.scene) })), ticket: charge.newTicket ?? null, ...creditsForResponse(charge) });
  } catch (err) {
    if (charge && !(user instanceof Error)) await refundCredits(user, charge);
    if (err instanceof HttpError) return handleRouteError(err);
    const code = err instanceof BlogPhotosError ? err.message : String((err as { status?: unknown }).status ?? "api");
    return handleRouteError(new HttpError(502, "internal_error", `글을 읽지 못했어요.${charge ? " 크레딧은 돌려드렸어요." : ""}${errorNote("auto/blog-photos", code)}`));
  }
}
