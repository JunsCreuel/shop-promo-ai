import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/session";
import { HttpError, handleRouteError, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/auto/analyze";
import { readRefLook } from "@/lib/auto/refLook";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { rateLimit } from "@/lib/security/rateLimit";

/**
 * POST /api/auto/ref-look — 참고 그림의 디자인 느낌 읽기 (크레딧 없음, 한 번 약 1~2원). 그림은 저장하지 않는다.
 * 횟수는 디테일 수정 대화와 같은 통 (계정 하루 100번 · 전체 하루 3,000번). 넘거나 읽지 못하면 look: null.
 */
const bodySchema = z.object({
  image: z
    .string()
    .max(3_000_000)
    .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
});

const PER_USER_PER_DAY = 100;
const GLOBAL_PER_DAY = 3000;
const DAY = 24 * 60 * 60;

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new HttpError(401, "unauthorized", "로그인이 필요해요.");
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return NextResponse.json({ ok: true, look: null });
    const manager = user.role === "manager";
    if (!manager) {
      const [mine, all] = await Promise.all([
        rateLimit(`talk:user:${user.uid}`, PER_USER_PER_DAY, DAY),
        rateLimit("understand:global", GLOBAL_PER_DAY, DAY),
      ]);
      if (!mine.ok || !all.ok) return NextResponse.json({ ok: true, look: null, limited: true });
    }
    const [head, data] = body.image.split(",");
    const type = head.slice(5, head.indexOf(";")) as "image/jpeg" | "image/png" | "image/webp";
    const meter = newMeter();
    try {
      const look = await withMeter(meter, () => readRefLook({ data, type }));
      await recordCost(user, "talk", meter, "ok");
      return NextResponse.json({
        ok: true,
        look,
        ...(manager ? { cost: meterSummary(meter) } : {}),
      });
    } catch {
      await recordCost(user, "talk", meter, "err");
      return NextResponse.json({ ok: true, look: null });
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
