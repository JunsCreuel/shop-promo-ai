import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACTING_SHOP_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { requireApiUser } from "@/lib/auth/guards";
import { revokeAllSessions } from "@/lib/auth/session";
import { assertSameOrigin, handleRouteError } from "@/lib/http";

/**
 * DELETE /api/auth/sessions — 모든 기기에서 로그아웃
 * 이 계정의 모든 세션을 서버에서 취소하고, 이 브라우저의 쿠키도 지운다.
 */
export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    await revokeAllSessions(user.uid);
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE_NAME);
    cookieStore.delete(ACTING_SHOP_COOKIE_NAME);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
