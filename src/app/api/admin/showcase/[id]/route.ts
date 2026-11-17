import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { removeShowcase, setShowcaseVisible } from "@/lib/showcase/store";

/** PATCH /api/admin/showcase/{id} { visible } — 첫 화면에 보이기·숨기기 / DELETE — 지우기 (그림 파일도). 관리자만 */

const bodySchema = z.object({ visible: z.boolean() });

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    await requireApiUser("manager");
    const { id } = await ctx.params;
    const body = await readJson(request, bodySchema);
    if (!(await setShowcaseVisible(id, body.visible))) throw new HttpError(404, "not_found", "예시를 찾을 수 없어요.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    await requireApiUser("manager");
    const { id } = await ctx.params;
    if (!(await removeShowcase(id))) throw new HttpError(404, "not_found", "예시를 찾을 수 없어요.");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
