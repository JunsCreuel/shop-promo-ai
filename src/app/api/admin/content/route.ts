import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { TEXT_KEY, setSiteText } from "@/lib/content/store";

/**
 * POST /api/admin/content — 첫 화면 글자 하나 고치기 (관리자만). 빈 글이면 기본 글로 되돌린다.
 * 화면 글자는 React 가 글자로만 그려서(HTML 아님) 넣은 내용이 코드로 실행되지 않는다.
 */
const bodySchema = z.object({
  key: z.string().regex(TEXT_KEY),
  value: z.string().max(500),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser("manager");
    const body = await readJson(request, bodySchema);
    await setSiteText(body.key, body.value, user.email ?? user.uid);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
