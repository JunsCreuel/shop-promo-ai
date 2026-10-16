import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ACTING_SHOP_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { homePathFor, parseManagerEmails, roleForEmail, safeNextPath } from "@/lib/auth/roles";
import { createSessionFromIdToken, sessionCookieOptions } from "@/lib/auth/session";
import { getShopByOwnerUid } from "@/lib/db/shops";
import { createUserIfMissing } from "@/lib/db/users";
import { getManagerEmailsRaw } from "@/lib/env";
import { handleRouteError, readJson } from "@/lib/http";

/**
 * POST /api/auth/session — 로그인(또는 가입 직후): ID 토큰 → 세션 쿠키
 *   body: { idToken, profile?: { name, phone }, next? }
 *   - users/{uid} 문서가 없으면 만든다. 역할은 MANAGER_EMAILS 에 있으면 manager, 아니면 owner.
 *   - 응답: { ok: true, role, redirectTo }
 *
 * DELETE /api/auth/session — 로그아웃: 쿠키 삭제
 */

const bodySchema = z.object({
  idToken: z.string().min(1),
  profile: z.object({ name: z.string().max(50), phone: z.string().max(30) }).optional(),
  next: z.string().max(300).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await readJson(request, bodySchema);
    const { sessionCookie, uid, email } = await createSessionFromIdToken(body.idToken);

    const user = await createUserIfMissing({
      uid,
      role: roleForEmail(email, parseManagerEmails(getManagerEmailsRaw())),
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

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(ACTING_SHOP_COOKIE_NAME);
  return NextResponse.json({ ok: true });
}
