import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { cleanSingleLine } from "@/lib/security/text";
import { saveProfile } from "@/lib/profile/store";
import { PROFILE_MAX } from "@/lib/profile/types";

/** POST /api/profile — 가게 프로필 저장 (본인 것만, 모두 선택 입력). 다시 보내면 덮어쓴다 */
const bodySchema = z.object({
  name: z.string().max(PROFILE_MAX.name).default(""),
  phone: z.string().max(PROFILE_MAX.phone).default(""),
  address: z.string().max(PROFILE_MAX.address).default(""),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    await saveProfile(user.uid, { name: cleanSingleLine(body.name), phone: cleanSingleLine(body.phone), address: cleanSingleLine(body.address) });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
