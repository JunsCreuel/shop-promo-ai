import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { sessionCookieOptions } from "@/lib/auth/session";
import { keyMatches, smokeKey, smokeSession } from "@/lib/auth/smokeLogin";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";

/**
 * POST /api/test/login — 배포 후 자동 점검 전용 시험 로그인 (출시 전 삭제, lib/auth/smokeLogin.ts 참고).
 * 헤더 x-smoke-key 가 콘솔의 SMOKE_TEST_KEY 와 같을 때만 시험 계정 하나로 로그인한다. 아니면 늘 404.
 */
const notFound = () => NextResponse.json({ ok: false }, { status: 404 });

export async function POST(request: Request) {
  if (!smokeKey()) return notFound();
  const ip = clientIpFrom(request.headers);
  const limit = await rateLimit(`smokelogin:ip:${ip}`, 30, 24 * 60 * 60).catch(() => ({ ok: true }));
  if (!limit.ok) return notFound();
  if (!keyMatches(request.headers.get("x-smoke-key"))) return notFound();
  const r = await smokeSession().catch((e) => ({ ok: false as const, code: String((e as { code?: unknown }).code ?? "error").slice(0, 80) }));
  if (!r.ok) return NextResponse.json({ ok: false, code: r.code }, { status: 503 });
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, r.cookie, sessionCookieOptions());
  return NextResponse.json({ ok: true });
}
