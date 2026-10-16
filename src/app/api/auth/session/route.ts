import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ACTING_SHOP_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { homePathFor, parseManagerEmails, roleForEmail, safeNextPath } from "@/lib/auth/roles";
import { createSessionFromIdToken, revokeSession, sessionCookieOptions } from "@/lib/auth/session";
import { getShopByOwnerUid } from "@/lib/db/shops";
import { createUserIfMissing } from "@/lib/db/users";
import { getManagerEmailsRaw } from "@/lib/env";
import { assertSameOrigin, handleRouteError, readJson } from "@/lib/http";

/**
 * POST /api/auth/session — 로그인(또는 가입 직후): ID 토큰 → 세션 쿠키
 *   body: { idToken, profile?: { name, phone }, next? }
 *   - users/{uid} 문서가 없으면 만든다.
 *     역할: MANAGER_EMAILS 에 있고 이메일 인증이 끝난 주소면 manager, 아니면 owner. (roleForEmail)
 *     한 번 만든 역할은 로그인할 때 다시 바꾸지 않는다. 매니저 지정은 scripts/grant-manager.ts 로도 한다.
 *   - 응답: { ok: true, role, redirectTo }
 *   - 다른 사이트에서 몰래 보낸 요청(로그인 CSRF)은 readJson 이 막는다:
 *     Content-Type 이 application/json 이 아니면 415, Origin·Sec-Fetch-Site 가 우리 사이트가 아니면 403.
 *
 * DELETE /api/auth/session — 로그아웃: 서버에서 세션을 취소하고(revokeSession) 쿠키를 지운다
 */

const bodySchema = z.object({
  idToken: z.string().min(1),
  profile: z.object({ name: z.string().max(50), phone: z.string().max(30) }).optional(),
  next: z.string().max(300).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await readJson(request, bodySchema);
    const { sessionCookie, uid, email, emailVerified } = await createSessionFromIdToken(body.idToken);

    const user = await createUserIfMissing({
      uid,
      role: roleForEmail(email, parseManagerEmails(getManagerEmailsRaw()), emailVerified),
      email: email ?? "",
      name: body.profile?.name ?? "",
      phone: body.profile?.phone ?? "",
    });

    const hasShop = user.role === "owner" ? Boolean(await getShopByOwnerUid(uid)) : false;
    const redirectTo = safeNextPath(body.next) ?? homePathFor(user.role, hasShop);

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, sessionCookie, sessionCookieOptions());
    cookieStore.delete(ACTING_SHOP_COOKIE_NAME);

    return NextResponse.json({ ok: true, role: user.role, redirectTo });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const cookieStore = await cookies();
    await revokeSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);
    cookieStore.delete(SESSION_COOKIE_NAME);
    cookieStore.delete(ACTING_SHOP_COOKIE_NAME);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
