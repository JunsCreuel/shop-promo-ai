import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { requireApiUser } from "@/lib/auth/guards";
import { createSessionFromIdToken, revokeAllSessions, sessionCookieOptions } from "@/lib/auth/session";
import { auth } from "@/lib/firebase/admin";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { verifyPassword } from "@/lib/security/identityToolkit";
import { passwordPolicyProblem } from "@/lib/security/password";
import { assertRateLimit } from "@/lib/security/rateLimit";
import { changePasswordBodySchema } from "@/lib/security/schemas";

/**
 * POST /api/auth/password { currentPassword, newPassword } — 비밀번호 바꾸기
 * 1. 현재 비밀번호로 다시 확인 (다른 사람이 열어 둔 화면에서 바꾸지 못하게)
 * 2. 새 비밀번호 규칙 확인 → Firebase 에 저장
 * 3. 모든 기기의 세션을 끊고, 이 브라우저에는 새 세션을 만든다
 * 비밀번호는 저장·기록하지 않는다.
 */
export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, changePasswordBodySchema);
    await assertRateLimit("reauthPerUser", user.uid);

    const record = await auth.getUser(user.uid);
    const email = record.email;
    if (!email) throw new HttpError(400, "invalid_request", "이메일로 가입한 계정만 비밀번호를 바꿀 수 있어요.");

    const problem = passwordPolicyProblem(body.newPassword, email);
    if (problem) throw new HttpError(400, "invalid_request", problem);
    if (body.newPassword === body.currentPassword) {
      throw new HttpError(400, "invalid_request", "지금 비밀번호와 다른 비밀번호를 정해 주세요.");
    }

    const check = await verifyPassword(email, body.currentPassword);
    if (!check || check.uid !== user.uid) throw new HttpError(400, "invalid_request", "지금 비밀번호가 맞지 않아요.");

    await auth.updateUser(user.uid, { password: body.newPassword });
    await revokeAllSessions(user.uid);
    // 취소 시각(초 단위)과 새 로그인 시각이 겹치지 않게 잠깐 기다린다
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const fresh = await verifyPassword(email, body.newPassword);
    const cookieStore = await cookies();
    if (!fresh) {
      cookieStore.delete(SESSION_COOKIE_NAME);
      return NextResponse.json({ ok: true, relogin: true });
    }
    const { sessionCookie } = await createSessionFromIdToken(fresh.idToken);
    cookieStore.set(SESSION_COOKIE_NAME, sessionCookie, sessionCookieOptions());
    return NextResponse.json({ ok: true, relogin: false });
  } catch (err) {
    return handleRouteError(err);
  }
}
