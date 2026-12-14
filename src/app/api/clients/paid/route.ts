import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { CLIENT_ID } from "@/lib/clients/clients";
import { setPaid } from "@/lib/clients/store";

/** PATCH /api/clients/paid { id, paid } — 관리자: 관리 서비스 이용 중 켜기 · 끄기 (켜진 가게만 앱 대화에서 기초 시안을 받는다) */
export async function PATCH(request: Request) {
  try {
    await requireApiUser("manager");
    const { id, paid } = await readJson(request, z.object({ id: z.string().regex(CLIENT_ID), paid: z.boolean() }));
    if (!(await setPaid(id, paid))) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
