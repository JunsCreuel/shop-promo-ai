import { NextResponse } from "next/server";
import { z } from "zod";
import { errorNote } from "@/lib/errorRef";
import { requireApiUser } from "@/lib/auth/guards";
import { creditsForResponse, getCreditStatus } from "@/lib/credits/credits";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { openSlotEdit } from "@/lib/designs/slotEdit";

/**
 * POST /api/designs/{id}/edit { slot } — 새 홍보물 시안 칸 하나의 수정 화면 사본 id (P-016 구조 4, lib/designs/slotEdit.ts).
 * 처음이면 나눠서 만들고(수정 1번, 칸마다 한 번), 이미 있으면 그대로 돌려준다.
 */
const bodySchema = z.object({ slot: z.number().int().min(0).max(9) });
const PER_IP_PER_DAY = 40;
const DAY = 24 * 60 * 60;

export const maxDuration = 240;

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    const { id } = await ctx.params;
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured()) throw new HttpError(503, "not_implemented", "수정 기능이 아직 연결되지 않았어요.");
    const limit = await rateLimit(`autosplit:ip:${clientIpFrom(request.headers)}`, PER_IP_PER_DAY, DAY);
    if (!limit.ok) throw new HttpError(429, "quota_exceeded", "오늘 열 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.");
    try {
      const r = await openSlotEdit(user, id, body.slot);
      const credits = r.charge ? creditsForResponse(r.charge) : await getCreditStatus(user).then((s) => ({ credits: s.unlimited ? null : s.balance })).catch(() => ({ credits: null }));
      return NextResponse.json({ ok: true, id: r.copyId, split: r.split, ...credits });
    } catch (err) {
      if (err instanceof HttpError) throw err;
      const code = String((err as { status?: unknown }).status ?? (err instanceof Error ? err.message.slice(0, 20) : "api"));
      throw new HttpError(502, "internal_error", `수정 화면을 준비하지 못했어요.${errorNote("designs/edit", code)}`);
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
