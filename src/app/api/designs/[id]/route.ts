import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { deleteDesign, designBodySchema, getDesign, updateDesign } from "@/lib/designs/designs";

/** GET·PUT·DELETE /api/designs/{id} — 내 디자인 하나 열기·고친 것 저장·지우기 (본인 것만) */

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    const { id } = await ctx.params;
    const d = await getDesign(user, id);
    // hqPaid: 인쇄용 고화질을 이미 한 번 받은 디자인 (편집기 버튼에 "1번 사용"을 붙일지, P-008 2026-11-25)
    return NextResponse.json({ ok: true, design: { id: d.id, title: d.title, sizeId: d.sizeId, style: d.style, mode: d.mode, background: d.background, layers: d.layers, pages: d.pages ?? null, meta: d.meta ?? null, hqPaid: Boolean(d.hqPaid) } });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    const { id } = await ctx.params;
    const body = await readJson(request, designBodySchema);
    return NextResponse.json({ ok: true, ...(await updateDesign(user, id, body)) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireApiUser();
    const { id } = await ctx.params;
    await deleteDesign(user, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
