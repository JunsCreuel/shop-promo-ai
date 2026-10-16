import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_PATH, SESSION_COOKIE_NAME } from "@/lib/auth/constants";

/**
 * Proxy (Next.js 16 에서 middleware 의 새 이름).
 *
 * 여기서는 "세션 쿠키가 있는지"만 보고, 없으면 로그인 화면으로 보낸다 (빠른 1차 확인).
 * 쿠키가 진짜인지, 권한이 있는지는 서버 화면·API 에서 다시 확인한다 (lib/auth/guards.ts).
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE_NAME)) {
    return NextResponse.next();
  }
  const loginUrl = new URL(LOGIN_PATH, request.url);
  loginUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};
