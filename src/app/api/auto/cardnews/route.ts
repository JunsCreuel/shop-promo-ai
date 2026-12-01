import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { getCreditStatus } from "@/lib/credits/credits";
import { CARDS_OPEN } from "@/components/auto-banner/productRules";
import { CardNewsError, REWRITE_MODES, rewritePage, suggestTopics, writeCardNews } from "@/lib/auto/cardNewsWriter";
import { LINE_MAX } from "@/components/card-news/cardNewsShape";
import { recordUsage } from "@/lib/admin/usage";

/**
 * POST /api/auto/cardnews — 카드뉴스 글 단계 (정보형, 2026-12-01 대표 "인스타 카드뉴스는 정보성 공유글").
 *   action "topics": 업종(+메모) → 주제 후보 3개
 *   action "write":  업종 · 주제 · 메모 · 가게 이름 · 장 수 → 장별 넣을 글 (그림 엔진 cardLooks 순서) + 안쪽 장마다 짜임
 *   action "rewrite": 한 장의 줄만 더 자세히 · 더 짧게 · 더 쉽게 (2026-12-01 대표 "내용 구성 문장 나누기가 너무 단순해, 사용자가 바꿀 수 있게")
 * 글 AI 한 번(크레딧 없음). CARDS_OPEN 이 닫힌 동안 관리자 · 무제한만. 같은 IP 하루 100번 · 전체 하루 2000번.
 */
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("topics"), industry: z.string().trim().min(1).max(60), memo: z.string().trim().max(600).default("") }),
  z.object({
    action: z.literal("write"),
    industry: z.string().trim().min(1).max(60),
    topic: z.string().trim().min(2).max(60),
    memo: z.string().trim().max(600).default(""),
    shop: z.string().trim().min(1).max(30),
    pages: z.union([z.literal(4), z.literal(6), z.literal(8)]).default(6),
  }),
  z.object({
    action: z.literal("rewrite"),
    industry: z.string().trim().min(1).max(60),
    topic: z.string().trim().min(2).max(60),
    memo: z.string().trim().max(600).default(""),
    look: z.enum(Object.keys(LINE_MAX) as [keyof typeof LINE_MAX, ...(keyof typeof LINE_MAX)[]]),
    texts: z.array(z.string().trim().min(1).max(40)).min(1).max(8),
    mode: z.enum(REWRITE_MODES),
  }),
]);

const DAY = 24 * 60 * 60;
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!CARDS_OPEN && user.role !== "manager" && !(await getCreditStatus(user)).unlimited) throw new HttpError(403, "plan_not_allowed", "카드뉴스는 준비 중이에요.");
    if (!isAiConfigured()) return jsonError(503, "not_implemented", "카드뉴스 글 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`cardnews:ip:${ip}`, 100, DAY), rateLimit("cardnews:global", 2000, DAY)]);
    if (!perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 써 주세요.");
    if (body.action === "topics") {
      const topics = await suggestTopics(body);
      await recordUsage(user, "cardnews-topics");
      return NextResponse.json({ ok: true, topics });
    }
    if (body.action === "rewrite") {
      const lines = await rewritePage({ ...body, max: LINE_MAX[body.look] });
      await recordUsage(user, "cardnews-rewrite");
      return NextResponse.json({ ok: true, lines });
    }
    const plan = await writeCardNews(body);
    await recordUsage(user, "cardnews-write");
    return NextResponse.json({ ok: true, plan });
  } catch (err) {
    if (err instanceof CardNewsError) {
      const msg = err.kind === "refusal" ? "이 주제로는 쓸 수 없어요. 주제를 바꿔 주세요." : err.kind === "facts" ? "글에 확인되지 않은 숫자가 들어가서 멈췄어요. 다시 눌러 주세요." : "글을 쓰지 못했어요. 다시 눌러 주세요.";
      return jsonError(502, "internal_error", msg);
    }
    return handleRouteError(err);
  }
}
