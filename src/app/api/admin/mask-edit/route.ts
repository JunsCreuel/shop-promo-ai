import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { maskEdit } from "@/lib/auto/maskEdit";

/** POST /api/admin/mask-edit — C안 시험: 글자 자리만 다시 그리기 (관리자만, 저장 안 함, 하루 30번) */
const img = z.string().max(15_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/);
const schema = z.object({
  original: img,
  guide: img,
  text: z.string().trim().min(1).max(60),
  region: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100), z.number().min(0.5).max(100), z.number().min(0.5).max(100)]),
});

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const user = await requireApiUser("manager");
    if (!(await rateLimit(`mask-edit:${user.uid}`, 30, 86_400)).ok) throw new HttpError(429, "quota_exceeded", "오늘 시험 횟수를 다 썼어요.");
    const body = await readJson(req, schema);
    return NextResponse.json(await maskEdit(body));
  } catch (e) {
    return handleRouteError(e);
  }
}
