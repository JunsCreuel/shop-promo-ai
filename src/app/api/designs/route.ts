import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { createDesign, designBodySchema, listDesigns } from "@/lib/designs/designs";

/**
 * GET  /api/designs — 내 디자인 목록 (최근 고친 순, 작은 그림 포함)
 * POST /api/designs — 디자인 저장 (사진은 서버가 Storage 에 올리고 주소로 바꿔 돌려준다)
 * 로그인한 본인 것만.
 */

export async function GET() {
  try {
    const user = await requireApiUser();
    return NextResponse.json({ ok: true, designs: await listDesigns(user) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, designBodySchema);
    return NextResponse.json({ ok: true, ...(await createDesign(user, body)) });
  } catch (err) {
    return handleRouteError(err);
  }
}
