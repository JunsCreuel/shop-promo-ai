import { NextResponse } from "next/server";
import { errorNote } from "@/lib/errorRef";
import { requireApiUser } from "@/lib/auth/guards";
import {
  chargeCredits,
  creditsForResponse,
  refundCredits,
  type Charge,
} from "@/lib/credits/credits";
import type { SessionUser } from "@/lib/types";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { recordTime } from "@/lib/admin/usage";
import {
  ImageGenError,
  generateBackground,
  generateHero,
  isImageConfigured,
  removeBackground,
  verifyHero,
} from "@/lib/auto/imageGen";
import { PHOTO_LOOK_IDS } from "@/components/auto-banner/looks";
import {
  CARD_IMAGE_IDS,
  CARD_IMAGE_PRESETS,
  STYLE_IDS,
  STYLE_PRESETS,
  type CardImageId,
  type StyleId,
} from "@/components/auto-banner/presets";

/**
 * POST /api/auto/image — 스타일 프리셋으로 배경 그림 1장 만들기 (fal.ai).
 * 화면에서는 스타일·비율·소재(짧은 영문)·색(HEX)만 받고, 프롬프트는 서버가 만든다.
 *
 * 비용: 1장 100크레딧, 시안 여러 장(사진 다시 만들기) 200크레딧 (lib/credits/plans.ts CREDIT_COST, 새 디자인 쿠폰이 있으면 무료). Seedream 4.5 장당 $0.04. 악용 막기: 같은 IP 하루 80장, 사이트 전체 하루 2000장.
 * 그림 한 장 비용은 fal 요금표 기준 (약 수십 원, 확인 필요). 콘솔에서 월 사용 한도를 꼭 걸어 둔다.
 */

/** AI 아트디렉터가 만든 사진 프롬프트 (서명 확인) */
const heroSchema = z.object({
  hero: z.object({
    prompt: z.string().min(1).max(700),
    aspect: z.enum(["9:16", "1:1", "2:3", "4:3"]),
    sig: z.string().max(100),
  }),
  ticket: z.string().max(60).optional(),
  look: z.enum(PHOTO_LOOK_IDS).default("auto"),
  count: z.number().int().min(1).max(4).default(1),
});

const bodySchema = z.object({
  style: z.enum([...STYLE_IDS, ...CARD_IMAGE_IDS] as [string, ...string[]]),
  orientation: z.enum(["portrait", "landscape"]),
  // 소재는 영문·숫자·기본 문장부호만 (프롬프트에 다른 지시를 끼워 넣지 못하게)
  subject: z
    .string()
    .max(120)
    .regex(/^[A-Za-z0-9 ,.'()-]*$/)
    .default(""),
  industry: z
    .string()
    .max(60)
    .regex(/^[A-Za-z0-9 ,.'()-]*$/)
    .default(""),
  palette: z
    .array(z.string().regex(/^#[0-9a-fA-F]{6}$/))
    .max(4)
    .default([]),
  mood: z.enum(["luxury", "warm", "clean", "bright", "chic", "natural"]).default("warm"),
  ticket: z.string().max(60).optional(),
  // 누끼가 필요 없는 자리(카드뉴스 내용 장)면 false
  cutout: z.boolean().default(true),
  // 사진 느낌 (실사·일러스트·애니·3D·수채화)
  look: z.enum(PHOTO_LOOK_IDS).default("auto"),
  // 시안 몇 장 (같은 크레딧 안에서 최대 4장)
  count: z.number().int().min(1).max(4).default(1),
});

const MOOD_TEXT: Record<string, string> = {
  luxury: "quiet luxury, refined and premium",
  warm: "warm, cozy and welcoming",
  clean: "clean, fresh and modern",
  bright: "bright, soft and lovely",
  chic: "chic, bold and sophisticated",
  natural: "natural, organic and calm",
};
const DEFAULT_SUBJECT = "skincare serum bottles, folded white towels and smooth spa stones";

// 비용은 크레딧이 막으므로 IP 제한은 넉넉히 (한 사람이 여러 기기에서 몰아 쓰는 악용만 막는다)
const PER_IP_PER_DAY = 80;
const GLOBAL_PER_DAY = 2000;
const DAY = 24 * 60 * 60;
const memory = new Map<string, { day: string; n: number }>();
function memoryHit(key: string, limit: number): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const cur = memory.get(key);
  const n = cur && cur.day === day ? cur.n + 1 : 1;
  memory.set(key, { day, n });
  if (memory.size > 5000) memory.clear();
  return n <= limit;
}

export const maxDuration = 120;

export async function POST(request: Request) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  try {
    user = await requireApiUser();
    const body = await readJson(request, z.union([heroSchema, bodySchema]));
    if (!isImageConfigured())
      return jsonError(503, "not_implemented", "사진 기능이 아직 연결되지 않았어요.");
    if ("hero" in body && !verifyHero(body.hero.prompt, body.hero.aspect, body.hero.sig))
      throw new HttpError(403, "forbidden", "확인되지 않은 그림 요청이에요.");

    const ip = clientIpFrom(request.headers);
    const okMem = memoryHit(`ip:${ip}`, PER_IP_PER_DAY) && memoryHit("global", GLOBAL_PER_DAY);
    const [perIp, global] = await Promise.all([
      rateLimit(`autoimg:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autoimg:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!okMem || !perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 만들 수 있는 사진 수를 다 썼어요. 내일 다시 써 주세요.",
      );

    charge = await chargeCredits(user, body.count > 1 ? "imageSet" : "image", body.ticket);
    // 새 디자인 쿠폰으로 무료인 요청은 1장씩 (화면이 시안 4장을 스타일마다 따로 부른다)
    const count = charge.ticket ? 1 : body.count;
    const t0 = Date.now();
    const imgs =
      "hero" in body
        ? await generateHero(body.hero.prompt, body.hero.aspect, body.look, count)
        : await generateBackground(
            body.style as StyleId | CardImageId,
            body.orientation,
            {
              subject: body.subject.trim() || DEFAULT_SUBJECT,
              palette: body.palette.length ? body.palette : ["warm beige", "soft brown"],
              mood: MOOD_TEXT[body.mood],
              industry: body.industry.trim(),
              look: body.look,
            },
            count,
          );
    const img = imgs[0];
    // 트렌디 배치는 주인공만 오린 누끼 사진도 같이 (같은 크레딧 안에서, 실패하면 원래 사진만)
    const preset =
      "hero" in body
        ? null
        : (CARD_IMAGE_PRESETS[body.style as CardImageId] ?? STYLE_PRESETS[body.style as StyleId]);
    const trend =
      Boolean(preset) &&
      !("hero" in body) &&
      body.cutout &&
      Boolean(preset?.layout || preset?.cutout);
    const t1 = Date.now();
    const cutout = trend ? await removeBackground(img.falUrl) : null;
    await Promise.all([
      recordTime(count > 1 ? "imageSet" : "image", t1 - t0),
      trend ? recordTime("cutout", Date.now() - t1) : null,
    ]);
    return NextResponse.json({
      ok: true,
      image: img.dataUrl,
      images: imgs.length > 1 ? imgs.map((g) => g.dataUrl) : undefined,
      cutout,
      width: img.width,
      height: img.height,
      ...creditsForResponse(charge),
    });
  } catch (err) {
    // AI 가 실패하면 뺀 크레딧을 돌려준다
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof ImageGenError) {
      const msg =
        err.kind === "blocked"
          ? "이 내용으로는 그림을 만들 수 없어요. 다른 스타일로 시도해 주세요."
          : `사진을 만들지 못했어요. 잠시 후 다시 시도해 주세요.${errorNote("auto/image", err.code)}`;
      return jsonError(502, "internal_error", msg);
    }
    return handleRouteError(err);
  }
}
