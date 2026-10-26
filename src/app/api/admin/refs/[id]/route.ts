import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { assertSameOrigin, handleRouteError } from "@/lib/http";
import { removeRef } from "@/lib/auto/refs";

/** DELETE /api/admin/refs/{id} — 레퍼런스 지우기 (관리자만) */
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    await requireApiUser("manager");
    await removeRef((await ctx.params).id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
