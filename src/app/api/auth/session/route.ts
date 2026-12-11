import { cookies, headers } from "next/headers";
import { errorNote } from "@/lib/errorRef";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ACTING_SHOP_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { homePathFor, parseManagerEmails, roleForEmail, safeNextPath } from "@/lib/auth/roles";
import { createSessionFromIdToken, revokeSession, sessionCookieOptions } from "@/lib/auth/session";
import { getShopByOwnerUid } from "@/lib/db/shops";
import { createUserIfMissing, getUser, updateUser } from "@/lib/db/users";
import { recordFunnel } from "@/lib/admin/usage";
import { settleTrialOnLogin } from "@/lib/credits/credits";
import { getManagerEmailsRaw, isUsingEmulators } from "@/lib/env";
import { HttpError, assertSameOrigin, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { buildConsents, hasRequiredConsents, saveConsents } from "@/lib/security/consentStore";
import { assertRateLimit } from "@/lib/security/rateLimit";
import { cleanSingleLine } from "@/lib/security/text";
import type { AppUser } from "@/lib/types";

/**
 * POST /api/auth/session — 로그인: ID 토큰 → 세션 쿠키
 *   body: { idToken, profile?: { name, phone }, next?, consents?, remember? }
 *   - remember (P-011): 로그인 상태 유지를 고르면 세션·쿠키 14일, 아니면 브라우저 세션 쿠키 (lib/auth/sessionCookie.ts)
 *   - IP 당 속도 제한 (무차별 시도 방지)
 *   - 방금(5분 안) 로그인한 토큰만 받는다 (createSessionFromIdToken 의 auth_time 확인)
 *   - users/{uid} 문서가 없을 때:
 *       · MANAGER_EMAILS 에 있고 이메일 인증이 끝난 주소 → 매니저로 만든다
 *       · 가입 동의 기록이 있으면 → 원장님으로 만든다
 *       · 구글 로그인으로 처음 왔고 body.consents(필수 약관 동의)가 있으면 → 동의를 남기고 원장님으로 만든다
 *       · 동의가 없으면 → 403 consent_required (화면이 약관 동의를 받고 같은 토큰으로 다시 보낸다)
 *       · 그 밖 → 403 (우리 가입 화면을 거치지 않고 Firebase 에 직접 만든 계정은 받지 않는다. 에뮬레이터는 requireSignupConsent 참고)
 *   - 원장님 계정이 MANAGER_EMAILS 에 있고, 이메일 인증을 마쳤고, 가게가 없으면 매니저로 바꾼다
 *     (가입은 언제나 원장님으로 시작하므로, 인증 뒤 첫 로그인 때 매니저가 된다. grant-manager 와 같은 조건)
 *   - 무료 체험 문 (2026-11-19 보안 점검): 새 가입은 같은 연결 하루 3계정 · 하루 전체 100건 안에서만 무료 체험 크레딧,
 *     못 받은 계정은 다음 로그인 때 다시 본다 (lib/credits/trialGate.ts). 문이 오류면 로그인은 그대로 (크레딧은 처음 쓸 때 예전처럼)
 *   - 응답: { ok: true, role, redirectTo }
 *   - 다른 사이트에서 몰래 보낸 요청(로그인 CSRF)은 readJson 이 막는다 (415 / 403).
 *
 * DELETE /api/auth/session — 로그아웃: 서버에서 세션을 취소하고(revokeSession) 쿠키를 지운다
 */

const bodySchema = z.object({
  idToken: z.string().min(1).max(4096),
  profile: z.object({ name: z.string().max(50), phone: z.string().max(30) }).optional(),
  next: z.string().max(300).optional(),
  consents: z
    .object({
      terms: z.literal(true),
      privacy: z.literal(true),
      marketing: z.boolean().default(false),
    })
    .optional(),
  /** 로그인 상태 유지 (P-011 2026-11-25 대표 승인): true 면 14일, 없거나 false 면 브라우저를 닫으면 로그아웃 (예전 그대로) */
  remember: z.boolean().default(false),
});

/**
 * 가입 동의 기록이 없는 계정을 막을지.
 * 배포 환경에서는 언제나 막는다. 에뮬레이터에서는 다른 모듈의 화면 테스트가 Firebase 에 직접 계정을 만들어 쓰므로
 * REQUIRE_SIGNUP_CONSENT=true 일 때만 막는다. (운영에서는 Firebase 콘솔에서 "사용자 직접 가입"도 꺼 둔다 — docs/SECURITY.md)
 */
function requireSignupConsent(): boolean {
  return !isUsingEmulators() || process.env.REQUIRE_SIGNUP_CONSENT === "true";
}

async function findOrCreateUser(input: {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  profile?: { name: string; phone: string };
  consents?: { terms: true; privacy: true; marketing: boolean };
  /** 구글로 로그인한 계정인지 (구글은 우리 가입 화면 없이 처음 오므로 여기서 동의를 받는다) */
  google: boolean;
}): Promise<{ user: AppUser; created: boolean }> {
  const managerEmails = parseManagerEmails(getManagerEmailsRaw());
  const wantsManager = roleForEmail(input.email, managerEmails, input.emailVerified) === "manager";
  const existing = await getUser(input.uid);

  if (existing) {
    if (existing.role === "owner" && wantsManager && !(await getShopByOwnerUid(input.uid))) {
      await updateUser(input.uid, { role: "manager" });
      return { user: { ...existing, role: "manager" }, created: false };
    }
    return { user: existing, created: false };
  }

  if (!wantsManager && input.google && input.consents) {
    await saveConsents(input.uid, buildConsents(input.consents));
  } else if (!wantsManager && requireSignupConsent() && !(await hasRequiredConsents(input.uid))) {
    if (input.google) throw new HttpError(403, "consent_required", "약관 동의가 필요해요.");
    throw new HttpError(
      403,
      "forbidden",
      "가입 절차를 마치지 않은 계정이에요. 회원가입 화면에서 다시 가입해 주세요.",
    );
  }
  const created = await createUserIfMissing({
    uid: input.uid,
    role: wantsManager ? "manager" : "owner",
    email: input.email ?? "",
    name: cleanSingleLine(input.profile?.name ?? ""),
    phone: cleanSingleLine(input.profile?.phone ?? ""),
  });
  // 퍼널: 새 가입 (관리자는 recordFunnel 이 세지 않음, 실패해도 로그인은 그대로)
  await recordFunnel("signup", created);
  return { user: created, created: true };
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request, bodySchema);
    const ip = clientIpFrom(await headers());
    await assertRateLimit("sessionPerIp", ip);
    const { sessionCookie, uid, email, emailVerified, provider } = await createSessionFromIdToken(
      body.idToken,
      body.remember,
    );

    const { user, created } = await findOrCreateUser({
      uid,
      email,
      emailVerified,
      profile: body.profile,
      consents: body.consents,
      google: provider === "google.com",
    });
    await settleTrialOnLogin(user, ip, created).catch((e) =>
      console.error(
        "[auth/session] 무료 체험 문",
        e instanceof Error ? e.message.slice(0, 200) : "",
      ),
    );

    const redirectTo = safeNextPath(body.next) ?? homePathFor();

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, sessionCookie, sessionCookieOptions(body.remember));
    cookieStore.delete(ACTING_SHOP_COOKIE_NAME);

    return NextResponse.json({ ok: true, role: user.role, redirectTo });
  } catch (err) {
    if (err instanceof HttpError) return handleRouteError(err);
    // 예상 못 한 오류는 화면에 오류 번호만, 실제 원인 코드(예: auth/insufficient-permission)는 그 번호와 함께 서버 기록에 (2026-11-19 기술 스택 단서 줄이기). 토큰·이메일은 담지 않는다
    const code = String((err as { code?: unknown }).code ?? "unknown").slice(0, 60);
    console.error(
      "[auth/session] 로그인 실패",
      code,
      err instanceof Error ? err.message.slice(0, 300) : "",
    );
    return jsonError(
      500,
      "internal_error",
      `로그인을 마치지 못했어요. 잠시 후 다시 시도해 주세요.${errorNote("auth/session", code)}`,
    );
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
