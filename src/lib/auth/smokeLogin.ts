import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { auth, db } from "@/lib/firebase/admin";
import { createUserIfMissing } from "@/lib/db/users";
import { buildConsents, saveConsents } from "@/lib/security/consentStore";
import { signInWithCustomToken, signInWithPasswordCode } from "@/lib/security/identityToolkit";
import { createSessionFromIdToken } from "./session";

/**
 * 시험용 로그인 (2026-10-30 사용자 허락: 출시 전까지만 쓰고, 출시를 앞두고 삭제).
 * 배포 후 자동 점검(tests/smoke)이 로그인한 화면까지 확인하려고 쓴다.
 *
 * 안전장치
 * - 환경 변수 SMOKE_TEST_KEY 가 콘솔에 없으면 기능 자체가 꺼진다 (404).
 * - 키는 시간차 공격을 막는 비교(timingSafeEqual)로 확인한다. 틀려도 404.
 * - 로그인되는 계정은 시험 전용 계정 하나뿐 (uid SMOKE_UID, 원장님 권한, 관리자 아님). 다른 사람 계정으로는 절대 로그인되지 않는다.
 * - 비밀번호는 저장하지 않고 키에서 매번 만든다 (HMAC).
 * 출시 전 삭제: 이 파일, src/app/api/test/login, tests/smoke 의 로그인 부분, 콘솔·GitHub 의 SMOKE_TEST_KEY.
 */

export const SMOKE_UID = "smoke-test-user";
export const SMOKE_EMAIL = "smoke-test@promo-smoke.invalid";

export function smokeKey(): string | null {
  const k = process.env.SMOKE_TEST_KEY?.trim();
  return k && k.length >= 24 ? k : null;
}

export function keyMatches(given: string | null): boolean {
  const key = smokeKey();
  if (!key || !given) return false;
  const a = createHmac("sha256", "smoke").update(key).digest();
  const b = createHmac("sha256", "smoke").update(given).digest();
  return timingSafeEqual(a, b);
}

/** 시험 계정을 만들거나 맞춰 두고, 세션 쿠키 값을 돌려준다. 실패하면 원인 코드 */
export async function smokeSession(): Promise<{ ok: true; cookie: string } | { ok: false; code: string }> {
  const key = smokeKey();
  if (!key) return { ok: false, code: "off" };
  const password = createHmac("sha256", key).update("smoke-password").digest("hex");
  try {
    await auth.getUser(SMOKE_UID);
    await auth.updateUser(SMOKE_UID, { email: SMOKE_EMAIL, password, emailVerified: true, disabled: false });
  } catch {
    await auth.createUser({ uid: SMOKE_UID, email: SMOKE_EMAIL, password, emailVerified: true, displayName: "시험 계정" });
  }
  // 1) 비밀번호 로그인 (이메일 로그인이 꺼져 있으면) 2) 커스텀 토큰 로그인
  let r = await signInWithPasswordCode(SMOKE_EMAIL, password);
  if (!r.ok) {
    const first = r.code;
    try {
      r = await signInWithCustomToken(await auth.createCustomToken(SMOKE_UID));
    } catch (e) {
      return { ok: false, code: `${first}/${String((e as { code?: unknown }).code ?? "custom_token").slice(0, 60)}` };
    }
  }
  if (!r.ok) return { ok: false, code: r.code };
  const s = await createSessionFromIdToken(r.idToken);
  // 원장님 계정으로 (가입 동의·가입 후 질문은 건너뛴 것으로, 등급은 프로 = 카드뉴스·블로그 화면까지 점검, 2026-11-18 스탠다드 → 프로)
  await saveConsents(SMOKE_UID, buildConsents({ terms: true, privacy: true, marketing: false }));
  await createUserIfMissing({ uid: SMOKE_UID, role: "owner", email: SMOKE_EMAIL, name: "시험 계정" });
  const now = new Date().toISOString();
  await db.collection("onboarding").doc(SMOKE_UID).set({ who: "", industry: "", shopName: "", volume: "", source: "", skipped: true, at: now }, { merge: true });
  await db.collection("credits").doc(SMOKE_UID).set({ plan: "pro", unit: 100, updatedAt: now }, { merge: true });
  return { ok: true, cookie: s.sessionCookie };
}
