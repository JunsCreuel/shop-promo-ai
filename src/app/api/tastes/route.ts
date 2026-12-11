import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { dropTaste, keepLook } from "@/lib/taste/store";
import { isTasteLook } from "@/lib/taste/tasteLooks";
import { isTasteId } from "@/lib/taste/tastes";

/** /api/tastes — 가게 취향 (본인 것만). POST = 받은 시안의 디자인을 기억 · DELETE = 하나 지우기. 둘 다 남은 취향을 돌려준다 */
const keepSchema = z.object({ look: z.string().max(30).refine(isTasteLook) });
const dropSchema = z.object({
  id: z.union([z.literal("look"), z.string().max(30).refine(isTasteId)]),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const { look } = await readJson(request, keepSchema);
    return NextResponse.json({ ok: true, taste: await keepLook(user, look) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireApiUser();
    const { id } = await readJson(request, dropSchema);
    return NextResponse.json({ ok: true, taste: await dropTaste(user, id) });
  } catch (err) {
    return handleRouteError(err);
  }
}
