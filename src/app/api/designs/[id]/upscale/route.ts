import { NextResponse } from "next/server";
import { errorNote } from "@/lib/errorRef";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import {
  ImageGenError,
  capPixels,
  hasAlpha,
  isImageConfigured,
  upscaleImage,
} from "@/lib/auto/imageGen";
import {
  chargeCredits,
  creditsForResponse,
  getCreditStatus,
  refundCredits,
  type Charge,
} from "@/lib/credits/credits";
import { perkLockedMessage, printHqAllowed } from "@/lib/credits/plans";
import {
  assetExists,
  claimHqUse,
  getDesign,
  hqExists,
  hqName,
  hqUsesOf,
  mergedHqName,
  readAsset,
  releaseHqUse,
  saveHq,
  saveMergedHq,
} from "@/lib/designs/designs";
import { hqFreeLeft } from "@/lib/designs/hqUses";
import { rateLimit } from "@/lib/security/rateLimit";
import { newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import type { SessionUser } from "@/lib/types";

/**
 * POST /api/designs/{id}/upscale — 인쇄용 고화질: 2배로 키운다. 유료 요금제·관리자만(lib/credits/plans.ts perks).
 * - { image }: 편집기가 지금 모습을 한 장으로 합친 그림 (P-008 2026-11-25 팀장 결정, 요금제팀 P-003 M12) — 그 한 장만 키운다.
 *   차감은 **디자인 하나에 한 번**(hqPaid): 고친 뒤 다시 받아도 안 뺀다. 같은 그림이면 저장한 것을 돌려준다 (다시 키우지 않음).
 *   예전엔 층마다 키워 나누기 디자인은 처음에 700(층 7개)이 빠졌는데 버튼엔 "처음 100"이었다.
 * - { name }: 예전 방식 (사진 한 장씩, 처음 한 번 100) — 편집기가 한 장 합치기로 바뀔 때까지 남김.
 * 원가(fal SeedVR2, 결과 메가픽셀당 $0.0025)는 통계 cost.upscale 에 쌓는다.
 */

const IMAGE = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/;
const bodySchema = z.union([
  z.object({ name: z.string().regex(/^[a-f0-9]{16}\.(jpg|png|webp)$/) }),
  // 합친 한 장 (원래 크기 JPEG·PNG — A3 인쇄 크기도 들어가게 넉넉히)
  z.object({ image: z.string().max(14_000_000).regex(IMAGE) }),
]);

export const maxDuration = 180;

/** 사람마다 하루 20번 (P-008 P2 팀장 결정 13-4 — 남용 막기, 저장본 돌려주기는 세지 않음) */
const HQ_PER_DAY = 20;
const DAY = 24 * 60 * 60;
/** 키우기 전 크기 상한 (P3, 약 4.5MP — 2K 디자인은 그대로) */
const HQ_MAX_PIXELS = 4_500_000;
async function dailyLimit(user: SessionUser): Promise<void> {
  const limit = await rateLimit(`hq:uid:${user.uid}`, HQ_PER_DAY, DAY);
  if (!limit.ok)
    throw new HttpError(
      429,
      "quota_exceeded",
      "오늘 인쇄용 고화질을 받을 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.",
    );
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  let claimed = false;
  let designId = "";
  const meter = newMeter();
  try {
    user = await requireApiUser();
    const { id } = await ctx.params;
    designId = id;
    const body = await readJson(request, bodySchema);
    const design = await getDesign(user, id);
    const status = await getCreditStatus(user);
    if (!status.unlimited && !printHqAllowed(status.plan))
      throw new HttpError(403, "plan_not_allowed", perkLockedMessage("printHq"));
    const balance = { credits: status.unlimited ? null : status.balance };

    if ("image" in body) {
      const m = IMAGE.exec(body.image) as RegExpExecArray;
      const buf = Buffer.from(m[2], "base64");
      const name = mergedHqName(buf);
      // 같은 그림이면 저장한 것 (세지 않음)
      if (await assetExists(user, id, name))
        return NextResponse.json({
          ok: true,
          url: `/api/designs/${id}/asset/${name}`,
          ...balance,
          hqFreeLeft: hqFreeLeft(hqUsesOf(design)),
        });
      if (!isImageConfigured())
        return jsonError(503, "not_implemented", "고화질 기능이 아직 연결되지 않았어요.");
      await dailyLimit(user);
      // 디자인 하나에 처음 포함 3번마다 1번 뺀다 (대표 승인 c3be324) — 차례는 거래로 먼저 센다 (동시에 두 번 와도 겹치지 않음, P4)
      const step = await claimHqUse(user, id);
      claimed = true;
      if (step.charge) charge = await chargeCredits(user, "upscale");
      const u = user;
      // 크기 상한 (P3): 인쇄 크기로 보내도 약 4.5MP 로 줄여 키운다
      const src = await capPixels(buf, HQ_MAX_PIXELS);
      const out = await withMeter(meter, () =>
        upscaleImage(src, src === buf ? `image/${m[1]}` : "image/jpeg"),
      );
      const url = await saveMergedHq(u, id, name, out.buf);
      await recordCost(u, "upscale", meter, "ok");
      return NextResponse.json({
        ok: true,
        url,
        ...(charge ? creditsForResponse(charge) : balance),
        hqFreeLeft: step.freeLeft,
      });
    }

    const { name } = body;
    // 투명할 수 있는 사진(PNG·WebP, 나누기의 누끼 층)은 먼저 읽어 투명한지 본다 — 투명하면 .hq.png (P-004 2026-11-25)
    const early = name.endsWith(".jpg") ? null : await readAsset(user, id, name);
    if (!name.endsWith(".jpg") && !early)
      throw new HttpError(404, "not_found", "사진을 찾을 수 없어요.");
    const alpha = early ? await hasAlpha(early.buf) : false;
    if (await hqExists(user, id, name, alpha))
      return NextResponse.json({
        ok: true,
        url: `/api/designs/${id}/asset/${hqName(name, alpha)}`,
        ...balance,
      });
    if (!isImageConfigured())
      return jsonError(503, "not_implemented", "고화질 기능이 아직 연결되지 않았어요.");
    const src = early ?? (await readAsset(user, id, name));
    if (!src) throw new HttpError(404, "not_found", "사진을 찾을 수 없어요.");

    await dailyLimit(user);
    charge = await chargeCredits(user, "upscale");
    const out = await withMeter(meter, () => upscaleImage(src.buf, src.type));
    const url = await saveHq(user, id, name, out.buf, out.type === "image/png");
    await recordCost(user, "upscale", meter, "ok");
    return NextResponse.json({ ok: true, url, ...creditsForResponse(charge) });
  } catch (err) {
    if (user && charge) await refundCredits(user, charge);
    if (user && claimed && designId) {
      try {
        await releaseHqUse(user, designId);
      } catch {
        // 되돌리기 실패 = 다음 번이 무료가 될 뿐 (손님 손해 없음)
      }
    }
    if (meter.fal.calls) await recordCost(user, "upscale", meter, "err");
    if (err instanceof ImageGenError)
      return jsonError(
        502,
        "internal_error",
        `고화질로 만들지 못했어요. 잠시 후 다시 시도해 주세요.${errorNote("designs/upscale", err.code)}`,
      );
    return handleRouteError(err);
  }
}
