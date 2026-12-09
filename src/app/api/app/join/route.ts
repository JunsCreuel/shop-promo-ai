import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { INVITE_CODE, appOpen } from "@/lib/clients/app";
import { claimInvite } from "@/lib/clients/store";

/** POST /api/app/join — 예전 웹 초대 링크. 사장님은 이제 스토어 앱에서 연결 코드로 (POST /api/app/device) */
export async function POST(request: Request) {
  try {
    const user = await requireApiUser("manager");
    if (!appOpen(new Date(), user.role)) throw new HttpError(403, "forbidden", "아직 열지 않았어요.");
    const { code } = await readJson(request, z.object({ code: z.string().regex(INVITE_CODE) }));
    const client = await claimInvite(code, user.uid);
    if (!client) throw new HttpError(404, "not_found", "초대 링크가 맞지 않거나 이미 쓰였어요.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
