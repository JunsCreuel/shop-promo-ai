import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { getGenerated, setManual } from "@/lib/stats/generated";

/**
 * 첫 화면 누적 생성 횟수 (관리자만, 2026-12-02 대표 "테스트로 생성한 누적횟수도 합치자").
 * POST { manual } — 원가 기록이 없던 때(2026-11-24 이전 · 관리자 시험 화면)에 만든 장수를 더함 (fal 결제 내역 기준, 덮어쓰기)
 */
const bodySchema = z.object({ manual: z.number().int().min(0).max(10_000_000) });

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireApiUser("manager");
    const body = await readJson(request, bodySchema);
    await setManual(body.manual);
    return NextResponse.json({ ok: true, generated: await getGenerated(true) });
  } catch (err) {
    return handleRouteError(err);
  }
}
