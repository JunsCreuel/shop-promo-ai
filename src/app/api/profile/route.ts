import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { cleanSingleLine } from "@/lib/security/text";
import { mergeProfile, saveProfile } from "@/lib/profile/store";
import { PROFILE_MAX } from "@/lib/profile/types";

/**
 * POST /api/profile — 가게 프로필 저장 (본인 것만, 모두 선택 입력). 다시 보내면 덮어쓴다.
 * merge: true = 만들기 결과 화면이 적은 칸만 남긴다 (빈 칸은 있던 값 그대로, P-018 B11)
 */
const bodySchema = z.object({
  name: z.string().max(PROFILE_MAX.name).default(""),
  phone: z.string().max(PROFILE_MAX.phone).default(""),
  address: z.string().max(PROFILE_MAX.address).default(""),
  merge: z.boolean().default(false),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    const p = {
      name: cleanSingleLine(body.name),
      phone: cleanSingleLine(body.phone),
      address: cleanSingleLine(body.address),
    };
    await (body.merge ? mergeProfile(user.uid, p) : saveProfile(user.uid, p));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
