import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { createSessionFromIdToken, sessionCookieOptions } from "@/lib/auth/session";
import { createUserIfMissing } from "@/lib/db/users";
import { auth } from "@/lib/firebase/admin";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { buildConsents, saveConsents } from "@/lib/security/consentStore";
import { sendVerificationEmail, verifyPassword } from "@/lib/security/identityToolkit";
import { passwordPolicyProblem } from "@/lib/security/password";
import { assertRateLimit } from "@/lib/security/rateLimit";
import { signupBodySchema } from "@/lib/security/schemas";

/**
 * POST /api/auth/signup — 원장님 회원가입 (서버에서 검사하고 계정을 만든다)
 *   body: { email, password, name, phone?, consents: { terms: true, privacy: true, marketing: boolean } }
 *   - 같은 사이트 + JSON 만 (readJson), IP 당 속도 제한
 *   - 비밀번호 규칙: 10자 이상, 영문+숫자, 이메일과 다름 (passwordPolicyProblem)
 *   - 역할은 언제나 owner. (매니저는 이메일 인증 뒤 첫 로그인 때 MANAGER_EMAILS 로, 또는 grant-manager 로)
 *   - 동의 기록(버전·시각)을 남기고, 인증 메일을 보내고, 바로 로그인 세션을 만든다.
 *   응답: { ok: true, redirectTo, verificationSent }
 *
 * 비밀번호는 Firebase Authentication 으로 바로 넘기고, 저장·기록하지 않는다.
 */

const DUPLICATE_MESSAGE = "가입을 마치지 못했어요. 이미 가입하셨다면 로그인하거나 비밀번호 찾기를 이용해 주세요.";

export async function POST(request: Request) {
  try {
    const body = await readJson(request, signupBodySchema);
    await assertRateLimit("signupPerIp", clientIpFrom(await headers()));

    const problem = passwordPolicyProblem(body.password, body.email);
    if (problem) throw new HttpError(400, "invalid_request", problem);

    let uid: string;
    try {
      const record = await auth.createUser({ email: body.email, password: body.password, displayName: body.name, emailVerified: false });
      uid = record.uid;
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (code === "auth/email-already-exists") throw new HttpError(400, "invalid_request", DUPLICATE_MESSAGE);
      if (code === "auth/invalid-password") throw new HttpError(400, "invalid_request", "비밀번호를 다시 정해 주세요.");
      if (code === "auth/invalid-email") throw new HttpError(400, "invalid_request", "이메일 주소 형식을 확인해 주세요.");
      throw err;
    }

    try {
      await saveConsents(uid, buildConsents(body.consents));
      await createUserIfMissing({ uid, role: "owner", email: body.email, name: body.name, phone: body.phone });
    } catch (err) {
      // 동의 기록 없이 계정만 남지 않게 되돌린다
      await auth.deleteUser(uid).catch(() => null);
      throw err;
    }

    // 방금 만든 비밀번호로 로그인해서 인증 메일을 보내고 세션을 만든다
    const signedIn = await verifyPassword(body.email, body.password);
    if (!signedIn) {
      return NextResponse.json({ ok: true, redirectTo: "/login", verificationSent: false });
    }
    const verificationSent = await sendVerificationEmail({ idToken: signedIn.idToken, uid });
    const { sessionCookie } = await createSessionFromIdToken(signedIn.idToken);
    (await cookies()).set(SESSION_COOKIE_NAME, sessionCookie, sessionCookieOptions());

    return NextResponse.json({ ok: true, redirectTo: "/dashboard/shop", verificationSent });
  } catch (err) {
    return handleRouteError(err);
  }
}
