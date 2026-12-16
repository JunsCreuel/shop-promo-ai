import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { requireApiUser } from "@/lib/auth/guards";
import { issueStudioCode } from "@/lib/auth/studioLink";
import { HttpError, handleRouteError, readJson } from "@/lib/http";

/** POST /api/admin/studio — 관리자: 지금 로그인을 PROMO 스튜디오에 넘길 한 번 쓰는 코드 */
const bodySchema = z.object({ challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });

export async function POST(request: Request) {
  try {
    const { challenge } = await readJson(request, bodySchema);
    const user = await requireApiUser("manager");
    const session = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    if (!session) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
    return NextResponse.json({ ok: true, code: await issueStudioCode(user.uid, session, challenge) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return handleRouteError(err);
  }
}
