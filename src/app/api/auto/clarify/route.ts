import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { z } from "zod";
import { handleRouteError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isAiConfigured } from "@/lib/auto/analyze";
import { ClarifyError, clarify } from "@/lib/auto/clarify";
import { recordUsage } from "@/lib/admin/usage";

/**
 * POST /api/auto/clarify — 만들기 전에 빠진 것만 묻기 (크레딧 없음).
 * 악용 막기: 같은 IP 하루 80번, 사이트 전체 하루 3000번. AI 가 안 되거나 횟수를 넘으면 묻지 않고 바로 만든다(ready).
 */

const bodySchema = z.object({
  text: z.string().max(1600),
  chosen: z.string().max(500).default(""),
  hasPhoto: z.boolean().default(false),
  hasMenuPhoto: z.boolean().default(false),
});

const PER_IP_PER_DAY = 80;
const GLOBAL_PER_DAY = 3000;
const DAY = 24 * 60 * 60;

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return NextResponse.json({ ok: true, ready: true, questions: [] });
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`autoclarify:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("autoclarify:global", GLOBAL_PER_DAY, DAY)]);
    if (!perIp.ok || !global.ok) return NextResponse.json({ ok: true, ready: true, questions: [] });
    const out = await clarify(body);
    await recordUsage(user, "clarify");
    return NextResponse.json({ ok: true, ...out });
  } catch (err) {
    // 묻기가 실패해도 만들기는 막지 않는다
    if (err instanceof ClarifyError) return NextResponse.json({ ok: true, ready: true, questions: [] });
    return handleRouteError(err);
  }
}
