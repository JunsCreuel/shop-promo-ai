import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { readPieceText } from "@/lib/designs/pieceRead";

/**
 * POST /api/designs/{사본 id}/piece-text { layer } — 예전 수정 사본의 글 조각 글 내용 · 글씨 모양 (P-025 ③, lib/designs/pieceRead.ts).
 * 이미 읽었거나 나누기 때 적힌 조각은 저장된 값을 그대로 (다시 읽지 않음). 비용은 받지 않는다 ("편집기 안 글 고치기는 무제한").
 */
const bodySchema = z.object({ layer: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/) });
const PER_USER_PER_DAY = 300;
const DAY = 24 * 60 * 60;

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    const { id } = await ctx.params;
    if (!/^[A-Za-z0-9_-]{6,40}$/.test(id)) throw new HttpError(404, "not_found", "디자인을 찾을 수 없어요.");
    const body = await readJson(request, bodySchema);
    const limit = await rateLimit(`piecetext:uid:${user.uid}`, PER_USER_PER_DAY, DAY);
    if (!limit.ok) throw new HttpError(429, "quota_exceeded", "오늘은 더 읽을 수 없어요. 내일 다시 해 주세요.");
    return NextResponse.json({ ok: true, ...(await readPieceText(user, id, body.layer)) });
  } catch (err) {
    return handleRouteError(err);
  }
}
