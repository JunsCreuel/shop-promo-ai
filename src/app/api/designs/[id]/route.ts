import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { assertSameOrigin, handleRouteError, readJson } from "@/lib/http";
import { deleteDesign, designBodySchema, getDesign, hqUsesOf, splitSlotsOf, updateDesign } from "@/lib/designs/designs";
import { hqFreeLeft } from "@/lib/designs/hqUses";

/** GET·PUT·DELETE /api/designs/{id} — 내 디자인 하나 열기·고친 것 저장·지우기 (본인 것만) */

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    const { id } = await ctx.params;
    const d = await getDesign(user, id);
    // hqFreeLeft: 다음 인쇄용 고화질이 무료인 횟수 (0 이면 "1번 사용", 처음 포함 3번마다 1번 — 대표 승인 c3be324, P-008)
    // splitPaid: 수정 1번을 이미 받은 시안 칸 (다시 나누면 무료라 버튼에 "1번 사용"을 붙이지 않음, P-018 A2)
    return NextResponse.json({ ok: true, design: { id: d.id, title: d.title, sizeId: d.sizeId, style: d.style, mode: d.mode, background: d.background, layers: d.layers, pages: d.pages ?? null, meta: d.meta ?? null, hqFreeLeft: hqFreeLeft(hqUsesOf(d)), splitPaid: splitSlotsOf(d) } });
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
