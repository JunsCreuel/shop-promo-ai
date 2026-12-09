import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { appOpen } from "@/lib/clients/app";
import { PROOF_ID } from "@/lib/clients/proofs";
import { answerChange } from "@/lib/clients/store";
import { appClient } from "@/lib/app/whose";

/** POST /api/app/shop { message, ok } — 대화에서 알아들은 가게 정보 바꾸기 카드에 사장님이 답한다 (ok = 바꾸기) */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
    if (!appOpen(new Date(), user.role)) throw new HttpError(403, "forbidden", "아직 열지 않았어요.");
    const { message, ok } = await readJson(request, z.object({ message: z.string().regex(PROOF_ID), ok: z.boolean() }));
    const client = await appClient(user);
    if (!client) throw new HttpError(404, "not_found", "연결된 가게가 없어요.");
    const row = await answerChange(client.id, message, ok);
    if (!row) throw new HttpError(409, "conflict", "이미 답한 내용이에요.");
    return NextResponse.json({ ok: true, message: row });
  } catch (err) {
    return handleRouteError(err);
  }
}
