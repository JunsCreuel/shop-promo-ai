import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { handleRouteError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { sendPasswordResetEmail } from "@/lib/security/identityToolkit";
import { RATE_LIMITS } from "@/lib/security/limits";
import { assertRateLimit, rateLimit } from "@/lib/security/rateLimit";
import { passwordResetBodySchema } from "@/lib/security/schemas";

/**
 * POST /api/auth/password-reset { email } — 비밀번호 재설정 메일 보내기
 * 가입 여부와 상관없이 언제나 같은 답을 한다 (가입한 이메일인지 알려 주지 않기 위해).
 * IP 당 제한을 넘으면 429, 같은 이메일로 너무 자주 보내면 조용히 보내지 않는다.
 */
const GENERIC_MESSAGE = "가입된 이메일이라면 비밀번호 재설정 메일을 보냈어요. 메일함(스팸함 포함)을 확인해 주세요.";

export async function POST(request: Request) {
  try {
    const { email } = await readJson(request, passwordResetBodySchema);
    await assertRateLimit("passwordResetPerIp", clientIpFrom(await headers()));
    const perEmail = await rateLimit(
      `passwordResetPerEmail:${email}`,
      RATE_LIMITS.passwordResetPerEmail.limit,
      RATE_LIMITS.passwordResetPerEmail.windowSec,
    );
    if (perEmail.ok) await sendPasswordResetEmail(email);
    return NextResponse.json({ ok: true, message: GENERIC_MESSAGE });
  } catch (err) {
    return handleRouteError(err);
  }
}
