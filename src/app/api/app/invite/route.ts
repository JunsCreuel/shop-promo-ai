import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { CLIENT_ID } from "@/lib/clients/clients";
import { makeInvite } from "@/lib/clients/store";

/** POST /api/app/invite { id, reuse? } — 관리자: 이 가게의 사장님 앱 초대 코드를 새로 만든다 (링크는 관리자가 직접 전함). reuse = 스토어 심사용, 써도 남는 코드 */
export async function POST(request: Request) {
  try {
    await requireApiUser("manager");
    const { id, reuse } = await readJson(
      request,
      z.object({ id: z.string().regex(CLIENT_ID), reuse: z.boolean().optional() }),
    );
    const code = await makeInvite(id, reuse === true);
    if (!code) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    return NextResponse.json({ ok: true, code });
  } catch (err) {
    return handleRouteError(err);
  }
}
