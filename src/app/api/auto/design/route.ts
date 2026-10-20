import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { DIRECTIONS, DesignError, designSpec } from "@/lib/auto/design";

/**
 * POST /api/auto/design — AI 아트디렉터가 배너 설계도 1장을 만든다 (화면이 방향을 바꿔 3번 부름).
 * 비용·악용 막기: 같은 IP 하루 45번(=15번 만들기), 사이트 전체 하루 900번. 다른 사이트에서 보낸 요청은 막는다.
 */

const str = (n: number) => z.string().max(n).default("");
const bodySchema = z.object({
  text: z.string().max(1000),
  chosen: str(500),
  direction: z.enum(DIRECTIONS.map((d) => d.id) as [string, ...string[]]),
  facts: z.object({
    name: str(60),
    category: str(60),
    intro: str(80),
    phone: str(40),
    benefit: str(80),
    period: str(60),
    menus: z.array(z.object({ name: str(40), price: str(20) })).max(12).default([]),
  }),
});

const PER_IP_PER_DAY = 45;
const GLOBAL_PER_DAY = 900;
const DAY = 24 * 60 * 60;
const memory = new Map<string, { day: string; n: number }>();
function memoryHit(key: string, limit: number): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const cur = memory.get(key);
  const n = cur && cur.day === day ? cur.n + 1 : 1;
  memory.set(key, { day, n });
  if (memory.size > 5000) memory.clear();
  return n <= limit;
}

export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    // 로그인한 원장님만 (AI 비용이 드는 기능)
    await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return jsonError(503, "not_implemented", "AI 아트디렉터가 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const okMem = memoryHit(`ip:${ip}`, PER_IP_PER_DAY) && memoryHit("global", GLOBAL_PER_DAY);
    const [perIp, global] = await Promise.all([rateLimit(`autodesign:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("autodesign:global", GLOBAL_PER_DAY, DAY)]);
    if (!okMem || !perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 쓸 수 있는 AI 디자인 횟수를 다 썼어요. 내일 다시 써 주세요.");

    const out = await designSpec({ text: body.text, chosen: body.chosen, facts: body.facts, direction: body.direction as (typeof DIRECTIONS)[number]["id"] });
    return NextResponse.json({ ok: true, ...out });
  } catch (err) {
    if (err instanceof DesignError) {
      return jsonError(502, "internal_error", err.kind === "refusal" ? "이 내용으로는 디자인할 수 없어요. 문장을 바꿔 주세요." : `AI 아트디렉터가 잠시 답하지 못했어요. 다시 시도해 주세요.${err.code ? ` (원인 코드 ${err.code})` : ""}`);
    }
    return handleRouteError(err);
  }
}
