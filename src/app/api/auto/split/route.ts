import { NextResponse } from "next/server";
import { z } from "zod";
import { errorNote } from "@/lib/errorRef";
import { requireApiUser } from "@/lib/auth/guards";
import { chargeCredits, creditsForResponse, getCreditStatus, refundCredits, type Charge } from "@/lib/credits/credits";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { splitFullRes } from "@/lib/auto/fullResSplit";
import { claimSplitSlot, releaseSplitSlot, slotImage } from "@/lib/designs/designs";

/**
 * POST /api/auto/split — 손님 화면 "수정" (2026-11-19 사용자 "포토샵 느낌으로 오브제를 집어 옮기고 글자도 넣고 지우되 화질이 깨지면 안 된다").
 * 결과 한 장을 원본 크기 그대로 물건·글자 레이어와 물건을 지운 배경으로 나눈다 (lib/auto/fullResSplit.ts). 화면이 받아 편집기용 디자인으로 저장한다.
 * 수정 1번 (사용자 선택 100크레딧, 원가 약 110원). 실패하면 돌려준다.
 * - { designId, slot }: 내 디자인에 저장된 그 시안 칸 그림을 서버가 읽어 나눈다. **시안 칸마다 한 번만 받는다**
 *   (P-018 A2 2026-11-28 팀장 점검: 시안을 다시 그린 뒤 수정 화면을 다시 열면 또 1번이 들었다). 장부 = designs.splitSlots.
 * - { image }: 아직 저장 전인 그림 (예전 방식) — 매번 1번.
 */
const PER_IP_PER_DAY = 40;
const GLOBAL_PER_DAY = 1500;
const DAY = 24 * 60 * 60;
const DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

const bodySchema = z
  .object({
    image: z.string().max(9_000_000).regex(DATA_URL).optional(),
    designId: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/).optional(),
    slot: z.number().int().min(0).max(9).optional(),
    // 사진 먼저로 고른 글자 없는 사진 (2026-11-25 수정 화면 깨끗한 음식 층) — 물건 층을 이 사진에서 오린다
    photo: z.string().max(7_000_000).regex(DATA_URL).optional(),
  })
  .refine((b) => b.image || (b.designId && b.slot !== undefined), { message: "image or designId+slot" });

export const maxDuration = 240;

export async function POST(request: Request) {
  let charge: Charge | null = null;
  let claimed: { id: string; slot: number } | null = null;
  const user = await requireApiUser().catch((e) => e as Error);
  try {
    if (user instanceof Error) throw user;
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "수정 기능이 아직 연결되지 않았어요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`autosplit:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("autosplit:global", GLOBAL_PER_DAY, DAY)]);
    if (!perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 열 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.");
    let image = body.image ?? "";
    let free = false;
    if (body.designId && body.slot !== undefined) {
      const saved = await slotImage(user, body.designId, body.slot);
      if (!saved) throw new HttpError(404, "not_found", "이 시안 그림을 찾지 못했어요. 잠시 후 다시 눌러 주세요.");
      image = `data:${saved.type};base64,${saved.buf.toString("base64")}`;
      free = !(await claimSplitSlot(user, body.designId, body.slot));
      if (!free) claimed = { id: body.designId, slot: body.slot };
    }
    if (!free) charge = await chargeCredits(user, "split");
    const out = await splitFullRes({ image, photo: body.photo });
    if (body.photo) console.info("[auto/split] 깨끗한 사진 층", `${out.cleaned}/${out.layers.filter((l) => l.kind === "object").length}`);
    const credits = charge ? creditsForResponse(charge) : await balanceOf(user);
    return NextResponse.json({ ok: true, w: out.w, h: out.h, plate: out.plate, layers: out.layers, ...credits });
  } catch (err) {
    if (!(user instanceof Error)) {
      if (charge) await refundCredits(user, charge);
      if (claimed) await releaseSplitSlot(user, claimed.id, claimed.slot).catch(() => null);
    }
    if (err instanceof HttpError) return handleRouteError(err);
    const code = String((err as { status?: unknown }).status ?? (err instanceof Error ? err.message.slice(0, 20) : "api"));
    return handleRouteError(new HttpError(502, "internal_error", `수정 화면을 준비하지 못했어요.${errorNote("auto/split", code)}`));
  }
}

/** 무료로 다시 나눈 칸: 빼지 않았으니 지금 남은 몫만 */
async function balanceOf(user: Parameters<typeof getCreditStatus>[0]): Promise<{ credits: number | null }> {
  const s = await getCreditStatus(user).catch(() => null);
  return { credits: s && !s.unlimited ? s.balance : null };
}
