import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { getCreditStatus } from "@/lib/credits/credits";
import { watermarkOn } from "@/lib/credits/plans";
import { freeMark } from "@/lib/auto/freeMark";
import { setSlotEdited } from "@/lib/designs/designs";

/**
 * PUT /api/designs/{id}/edited — 새 홍보물 시안 칸을 고친 모습으로 (P-016 구조 4, lib/designs/designs.ts setSlotEdited).
 * { slot, image } = 수정 화면 [완료] 때 합친 한 장 · { slot, clear: true } = 처음 그림으로.
 * 무료 체험은 서버가 표시를 박아 둔다 (처음 그림과 같게, lib/auto/freeMark.tsx)
 */
const IMAGE = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;
const bodySchema = z.union([
  z.object({ slot: z.number().int().min(0).max(9), image: z.string().max(12_000_000).regex(IMAGE) }),
  z.object({ slot: z.number().int().min(0).max(9), clear: z.literal(true) }),
]);

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    const { id } = await ctx.params;
    const body = await readJson(request, bodySchema);
    if ("clear" in body) return NextResponse.json({ ok: true, url: await setSlotEdited(user, id, body.slot, null) });
    const status = await getCreditStatus(user).catch(() => null);
    const image = status && !status.unlimited && watermarkOn(status.plan) ? await freeMark(body.image) : body.image;
    const data = /^data:image\/[a-z]+;base64,([A-Za-z0-9+/=]+)$/.exec(image)?.[1] ?? "";
    return NextResponse.json({ ok: true, url: await setSlotEdited(user, id, body.slot, Buffer.from(data, "base64")) });
  } catch (err) {
    return handleRouteError(err);
  }
}
