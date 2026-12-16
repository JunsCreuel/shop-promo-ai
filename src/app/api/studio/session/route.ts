import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { takeStudioSession } from "@/lib/auth/studioLink";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";

/** POST /api/studio/session — PROMO 스튜디오: 한 번 쓰는 코드 + verifier → 로그인 값 (lib/auth/studioLink.ts) */
const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const bodySchema = z.object({ code: token, verifier: token });

export async function POST(request: Request) {
  try {
    const { code, verifier } = await readJson(request, bodySchema);
    const ok = await rateLimit(`studio:ip:${clientIpFrom(await headers())}`, 20, 600);
    if (!ok.ok) throw new HttpError(429, "quota_exceeded", "잠시 뒤에 다시 시도해 주세요.");
    return NextResponse.json({ ok: true, session: await takeStudioSession(code, verifier) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return handleRouteError(err);
  }
}
