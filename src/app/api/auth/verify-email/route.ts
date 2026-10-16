import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { assertSameOrigin, handleRouteError } from "@/lib/http";
import { isEmailVerified } from "@/lib/security/emailVerification";
import { sendVerificationEmail } from "@/lib/security/identityToolkit";
import { assertRateLimit } from "@/lib/security/rateLimit";

/**
 * POST /api/auth/verify-email — 인증 메일 다시 보내기 (로그인한 본인에게만)
 * 응답: { ok: true, alreadyVerified } / 실패 { ok: false, code, message }
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    if (await isEmailVerified(user.uid)) return NextResponse.json({ ok: true, alreadyVerified: true });
    await assertRateLimit("verifyEmailPerUser", user.uid);
    const sent = await sendVerificationEmail({ uid: user.uid });
    if (!sent) {
      return NextResponse.json(
        { ok: false, code: "internal_error", message: "메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요." },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true, alreadyVerified: false });
  } catch (err) {
    return handleRouteError(err);
  }
}
