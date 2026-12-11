import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { handleRouteError, readJson } from "@/lib/http";
import { cleanSingleLine } from "@/lib/security/text";
import { saveOnboarding } from "@/lib/onboarding/store";
import { INDUSTRY_IDS, SOURCE_IDS, VOLUME_IDS, WHO_IDS } from "@/components/onboarding/questions";

/** POST /api/onboarding — 가입 후 질문 답 저장 (건너뛰면 skipped: true, 빈 답). 다시 보내면 덮어쓴다 */
const oneOf = (ids: string[]) =>
  z
    .string()
    .max(20)
    .refine((v) => v === "" || ids.includes(v))
    .default("");
const bodySchema = z.object({
  who: oneOf(WHO_IDS),
  industry: oneOf(INDUSTRY_IDS),
  shopName: z.string().max(40).default(""),
  volume: oneOf(VOLUME_IDS),
  source: oneOf(SOURCE_IDS),
  skipped: z.boolean().default(false),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    await saveOnboarding(user.uid, { ...body, shopName: cleanSingleLine(body.shopName) });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
