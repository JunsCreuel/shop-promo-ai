import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { understand } from "@/lib/auto/understand";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordAnonUsage, recordCost, recordUsage } from "@/lib/admin/usage";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { UNDERSTAND_MAX, UNDERSTAND_OPEN } from "@/components/auto-banner/agent/understandCheck";
import { ORDER_MAX, TALK_KEEP } from "@/components/auto-banner/agent/agentTalk";

/**
 * POST /api/auto/understand — 사장님 자유 글을 주문서 칸에 나눠 넣기 (P-023 2단계, 크레딧 없음, 한 번 약 0.6원).
 * 2026-12-01 대표 "손님이 문답하는 형식으로 진행할 거야" → 손님에게 엶 (UNDERSTAND_OPEN): 로그인 전에도 부를 수 있고, 로그인은 지금처럼 "만들기" 때.
 * 남용 막기 (안 docs/design/ux-review-2026-11-26/agent-qa.md ②): 로그인 전 같은 연결 하루 30번 · 로그인 뒤 계정당 하루 100번 · 사이트 전체 하루 3,000번 · 글 400자(넘으면 400).
 * 제한 열쇠는 연결 주소 · 계정 id 뿐이고 rateLimit 가 sha256 으로 바꿔 저장한다 (이메일 같은 개인정보는 넣지 않음). 관리자는 세지 않음.
 * 횟수를 넘거나 글 AI 가 안 되거나 실패하면 result: null — 화면은 오류 없이 지금 규칙 흐름(carryOver)으로 간다. 원가 = 관리자 통계 cost.understand, 원가 숫자는 관리자 응답에만.
 */
const bodySchema = z.object({
  text: z.string().min(1).max(UNDERSTAND_MAX),
  industry: z
    .enum([
      "",
      "food",
      "cafe",
      "fitness",
      "skin",
      "hair",
      "nail",
      "clinic",
      "academy",
      "store",
      "etc",
    ])
    .default(""),
  situation: z.string().max(40).default(""),
  // 대화 에이전트 1단계 (2026-12-02 대표): 지금 화면이 묻는 말 · 최근 대화 (답을 짓는 데만, 칸은 owner_text 에서만 채움)
  ask: z.string().max(80).optional(),
  talk: z
    .array(z.object({ who: z.enum(["owner", "promo"]), text: z.string().max(UNDERSTAND_MAX) }))
    .max(TALK_KEEP)
    .optional(),
  // 에이전트 고도화 (2026-12-03): 지금 주문서 요약 (답 · 바꿀 값 알아보기에만, 칸은 owner_text 에서만 채움)
  order: z.string().max(ORDER_MAX).optional(),
});

const PER_IP_PER_DAY = 30;
const PER_USER_PER_DAY = 100;
const GLOBAL_PER_DAY = 3000;
const DAY = 24 * 60 * 60;

export const maxDuration = 30;

const quiet = () => NextResponse.json({ ok: true, result: null });

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!UNDERSTAND_OPEN && user?.role !== "manager")
      throw new HttpError(
        user ? 403 : 401,
        user ? "forbidden" : "unauthorized",
        "로그인이 필요해요.",
      );
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return quiet();
    const manager = user?.role === "manager";
    if (!manager) {
      const own = user
        ? rateLimit(`understand:user:${user.uid}`, PER_USER_PER_DAY, DAY)
        : rateLimit(`understand:ip:${clientIpFrom(request.headers)}`, PER_IP_PER_DAY, DAY);
      const [mine, all] = await Promise.all([
        own,
        rateLimit("understand:global", GLOBAL_PER_DAY, DAY),
      ]);
      if (!mine.ok || !all.ok) return quiet();
    }
    const meter = newMeter();
    try {
      const r = await withMeter(meter, () => understand(body));
      await Promise.all([
        recordCost(user, "understand", meter, "ok"),
        user ? recordUsage(user, "understand") : recordAnonUsage("understand"),
      ]);
      return NextResponse.json({
        ok: true,
        result: r.fills,
        talk: {
          kind: r.kind,
          reply: r.reply,
          answers: r.answers,
          changes: r.changes,
          make: r.make,
          design: r.design,
        },
        ...(manager ? { cost: meterSummary(meter) } : {}),
      });
    } catch {
      await recordCost(user, "understand", meter, "err");
      return quiet();
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
