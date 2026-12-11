import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { PROOF_ID } from "@/lib/clients/proofs";
import { answerChange } from "@/lib/clients/store";
import { appCaller } from "@/lib/app/device";

/** POST /api/app/shop { message, ok } — 대화에서 알아들은 가게 정보 바꾸기 카드에 사장님이 답한다 (ok = 바꾸기) */
export async function POST(request: Request) {
  try {
    const { message, ok } = await readJson(
      request,
      z.object({ message: z.string().regex(PROOF_ID), ok: z.boolean() }),
    );
    const { client } = await appCaller(request);
    const row = await answerChange(client.id, message, ok);
    if (!row) throw new HttpError(409, "conflict", "이미 답한 내용이에요.");
    return NextResponse.json({ ok: true, message: row });
  } catch (err) {
    return handleRouteError(err);
  }
}
