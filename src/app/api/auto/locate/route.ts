import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { locateAt } from "@/lib/auto/resultTalk";
import { draftImage } from "@/lib/auto/draftImage";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";
import { LINES_MAX } from "@/components/auto-banner/agent/resultPlan";

/**
 * POST /api/auto/locate — 시안을 누른 자리의 글 찾기 (2026-12-07 대표 "클릭하면 폰트나 글자 크기 위치를 쉽게" → B안 "누르면 고르는 카드"). 크레딧 없음, 한 번 약 1원.
 * 저장된 시안 그림을 서버가 읽어(주인 확인) 누른 자리 [x, y] (0~100) 의 글 줄과 상자를 준다. 글이 아니면 target: null (화면은 배경 고르기).
 * 횟수는 디테일 수정 대화와 같은 통 (계정 하루 100번 · 전체 하루 3,000번). 넘으면 limited: true.
 */
const bodySchema = z.object({
  designId: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/),
  slot: z.number().int().min(0).max(9),
  lines: z.array(z.string().trim().max(60)).min(1).max(LINES_MAX),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});

const PER_USER_PER_DAY = 100;
const GLOBAL_PER_DAY = 3000;
const DAY = 24 * 60 * 60;

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return NextResponse.json({ ok: true, target: null });
    const manager = user.role === "manager";
    if (!manager) {
      const [mine, all] = await Promise.all([
        rateLimit(`talk:user:${user.uid}`, PER_USER_PER_DAY, DAY),
        rateLimit("understand:global", GLOBAL_PER_DAY, DAY),
      ]);
      if (!mine.ok || !all.ok) return NextResponse.json({ ok: true, target: null, limited: true });
    }
    const image = await draftImage(user, body.designId, body.slot);
    if (!image) throw new HttpError(404, "not_found", "시안을 찾지 못했어요.");
    const meter = newMeter();
    try {
      const target = await withMeter(meter, () => locateAt(image, body.lines, [body.x, body.y]));
      await recordCost(user, "talk", meter, "ok");
      return NextResponse.json({
        ok: true,
        target: target ?? null,
        ...(manager ? { cost: meterSummary(meter) } : {}),
      });
    } catch {
      await recordCost(user, "talk", meter, "err");
      return NextResponse.json({ ok: true, target: null, failed: true });
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
