import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { aiDataSchema, listsSchema, setSiteData } from "@/lib/content/store";

/**
 * PUT /api/admin/site-data — 첫 화면 질문 문장·예시 문장, AI 데이터(레퍼런스·광고 멘트) 저장 (관리자만).
 * 칸을 null 로 보내면 그 칸을 코드 기본값으로 되돌린다. 저장하면 다음 AI 요청부터 바로 쓰인다.
 */
const bodySchema = z.object({
  lists: listsSchema.partial().nullable().optional(),
  ai: aiDataSchema.nullable().optional(),
});

export async function PUT(request: Request) {
  try {
    const user = await requireApiUser("manager");
    const body = await readJson(request, bodySchema);
    await setSiteData(body, user.email ?? user.uid);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
