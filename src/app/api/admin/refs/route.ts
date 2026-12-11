import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { REF_GROUP_IDS, REF_SHAPE_IDS, addRef, listRefs } from "@/lib/auto/refs";

/**
 * GET  /api/admin/refs — 상용 배너 레퍼런스 목록 (관리자만)
 * POST /api/admin/refs — 레퍼런스 1장 올리기 (화면에서 긴 변 1280px JPG 로 줄여 보낸다)
 */

const JPG = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;
const bodySchema = z.object({
  image: z.string().max(3_000_000).regex(JPG),
  group: z.enum(REF_GROUP_IDS),
  shape: z.enum(REF_SHAPE_IDS),
  note: z.string().trim().max(80).default(""),
});

export async function GET() {
  try {
    await requireApiUser("manager");
    return NextResponse.json(
      { ok: true, refs: await listRefs() },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireApiUser("manager");
    const body = await readJson(request, bodySchema);
    const data = Buffer.from(body.image.match(JPG)![1], "base64");
    if (data.length < 1000 || data[0] !== 0xff || data[1] !== 0xd8)
      throw new HttpError(400, "invalid_request", "JPG 사진이 아니에요.");
    const ref = await addRef({ data, group: body.group, shape: body.shape, note: body.note });
    return NextResponse.json({ ok: true, ref });
  } catch (err) {
    return handleRouteError(err);
  }
}
