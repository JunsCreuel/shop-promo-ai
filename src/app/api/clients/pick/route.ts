import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { CLIENT_COOKIE, CLIENT_ID } from "@/lib/clients/clients";
import { getClient } from "@/lib/clients/store";

/** POST { id } = 이 가게로 만들기 (관리자 브라우저에 기억) · { id: null } = 그만두기 */
export async function POST(request: Request) {
  try {
    await requireApiUser("manager");
    const { id } = await readJson(
      request,
      z.object({ id: z.string().regex(CLIENT_ID).nullable() }),
    );
    const res = NextResponse.json({ ok: true });
    if (!id) {
      res.cookies.delete(CLIENT_COOKIE);
      return res;
    }
    if (!(await getClient(id))) throw new HttpError(404, "not_found", "가게를 찾을 수 없어요.");
    res.cookies.set(CLIENT_COOKIE, id, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
