import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { getCreditStatus } from "@/lib/credits/credits";
import { CARDS_OPEN } from "@/components/auto-banner/productRules";
import { CardNewsError, REWRITE_MODES, revisePages, rewritePage, suggestTopics, understand, writeCardNews } from "@/lib/auto/cardNewsWriter";
import { CardTalkError, lookSchema, pageSchema, styleSchema, talkCardNews } from "@/lib/auto/cardNewsAgent";
import { LOOKS_MAX, PAGES_MAX, PHOTOS_MAX } from "@/components/card-news/cardPage";
import { CATEGORIES, LINE_MAX, type CardLookId } from "@/components/card-news/cardNewsShape";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost, recordUsage } from "@/lib/admin/usage";

/**
 * POST /api/auto/cardnews — 카드뉴스 에이전트의 글 단계 (2026-12-01 대표 "카드뉴스는 홍보물이랑 다른 접근방식" · "에이전트화는 모든 부분에").
 *   talk = 대화로 만들고 고치기 (lib/auto/cardNewsAgent.ts, 2026-12-04) · understand · topics · write · revise · rewrite = 예전 질문지 방식 (lib/auto/cardNewsWriter.ts)
 * 글 AI 한 번(크레딧 없음, 대화 한 번 약 20~35원). 대화는 로그인한 손님 모두 — 계정 하루 20번 · 손님 전체 하루 500번. 예전 방식은 관리자 · 무제한만.
 */
const answers = z.record(z.string().max(30), z.string().trim().max(600)).default({});
const LOOKS = Object.keys(LINE_MAX) as [CardLookId, ...CardLookId[]];
const page = z.object({ look: z.enum(LOOKS), texts: z.array(z.string().trim().min(1).max(40)).min(1).max(8), scene: z.string().trim().max(160).default("") });
const category = z.enum(CATEGORIES);
const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("talk"),
    talk: z.array(z.object({ who: z.enum(["me", "promo"]), text: z.string().trim().min(1).max(1500) })).min(1).max(40),
    pages: z.array(pageSchema).max(PAGES_MAX).default([]),
    style: styleSchema.nullable().default(null),
    // 보여 준 첫 장들과 그중 누른 번호 (1부터)
    looks: z.array(lookSchema).max(LOOKS_MAX).default([]),
    pick: z.number().int().min(0).max(LOOKS_MAX).default(0),
    // 올린 사진을 긴 변 448 JPEG 로 줄인 것 (어느 장에 어떤 사진인지 알아보는 데만 씀)
    photos: z.array(z.string().regex(/^[A-Za-z0-9+/=]+$/).max(200_000)).max(PHOTOS_MAX).default([]),
  }),
  z.object({ action: z.literal("understand"), text: z.string().trim().min(1).max(800) }),
  z.object({ action: z.literal("topics"), seed: z.string().trim().max(60).default(""), category: z.union([category, z.literal("")]).default("") }),
  z.object({ action: z.literal("write"), category, topic: z.string().trim().min(2).max(60), answers, account: z.string().trim().max(30).default(""), pages: z.number().int().min(3).max(8).default(6) }),
  z.object({ action: z.literal("revise"), category, topic: z.string().trim().min(2).max(60), answers, pages: z.array(page).min(2).max(10), instruction: z.string().trim().min(1).max(300) }),
  z.object({ action: z.literal("rewrite"), topic: z.string().trim().min(2).max(60), answers, look: z.enum(LOOKS), texts: z.array(z.string().trim().min(1).max(40)).min(1).max(8), mode: z.enum(REWRITE_MODES) }),
]);

const DAY = 24 * 60 * 60;
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    const manager = user.role === "manager" || (await getCreditStatus(user)).unlimited;
    if (!manager && !(CARDS_OPEN && body.action === "talk")) throw new HttpError(403, "plan_not_allowed", "카드뉴스는 준비 중이에요.");
    if (!isAiConfigured()) return jsonError(503, "not_implemented", "카드뉴스 글 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const limits = await Promise.all([
      rateLimit(`cardnews:ip:${ip}`, 150, DAY),
      rateLimit("cardnews:global", 3000, DAY),
      ...(manager ? [] : [rateLimit(`cardnews:user:${user.uid}`, 20, DAY), rateLimit("cardnews:guests", 500, DAY)]),
    ]);
    if (limits.some((l) => !l.ok)) throw new HttpError(429, "quota_exceeded", "오늘 이용할 수 있는 횟수를 모두 사용했어요. 내일 이어서 만들어 주세요.");
    await recordUsage(user, `cardnews-${body.action}`);
    switch (body.action) {
      case "talk": {
        const meter = newMeter();
        const today = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
        try {
          const out = await withMeter(meter, () => talkCardNews({ ...body, today }));
          await recordCost(user, "talk", meter, "ok");
          return NextResponse.json({ ok: true, ...out, ...(user.role === "manager" ? { cost: meterSummary(meter) } : {}) });
        } catch (e) {
          await recordCost(user, "talk", meter, "err");
          throw e;
        }
      }
      case "understand":
        return NextResponse.json({ ok: true, ...(await understand(body)) });
      case "topics":
        return NextResponse.json({ ok: true, topics: await suggestTopics(body) });
      case "write":
        return NextResponse.json({ ok: true, pages: await writeCardNews(body) });
      case "revise":
        return NextResponse.json({ ok: true, ...(await revisePages(body)) });
      case "rewrite":
        return NextResponse.json({ ok: true, lines: await rewritePage({ ...body, max: LINE_MAX[body.look] }) });
    }
  } catch (err) {
    if (err instanceof CardTalkError) return jsonError(502, "internal_error", err.kind === "refusal" ? "이 내용으로는 만들 수 없어요. 다르게 말해 주세요." : "답을 만들지 못했어요. 다시 보내 주세요.");
    if (err instanceof CardNewsError) {
      const msg = err.kind === "refusal" ? "이 내용으로는 쓸 수 없어요. 다르게 말해 주세요." : err.kind === "facts" ? "확인되지 않은 숫자가 들어가서 멈췄어요. 다시 눌러 주세요." : "글을 쓰지 못했어요. 다시 눌러 주세요.";
      return jsonError(502, "internal_error", msg);
    }
    return handleRouteError(err);
  }
}
