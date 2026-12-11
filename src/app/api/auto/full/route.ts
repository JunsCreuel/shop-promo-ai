import { NextResponse } from "next/server";
import { errorNote } from "@/lib/errorRef";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import {
  chargeCredits,
  creditsForResponse,
  getCreditStatus,
  refundCredits,
  ticketRendersLeft,
  type Charge,
} from "@/lib/credits/credits";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { FULL_ASPECTS, fullRender, type Merge, type Prefer } from "@/lib/auto/fullRender";
import { topColors } from "@/lib/auto/palette";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { getTaste } from "@/lib/taste/store";
import { tasteLine } from "@/lib/taste/tasteDraw";
import { EMPTY_TASTE } from "@/lib/taste/tastes";
import { recordCost, recordTells } from "@/lib/admin/usage";
import { CARD_LOOKS, DRAFT_LAYOUT_IDS, type DraftLayout } from "@/components/admin/fullDraft";
import { isCardLook } from "@/lib/auto/cardLooks";
import {
  ALL_CUSTOMER_LOOKS,
  ITEM_LOOKS,
  LOOK_FAMILY,
  MERGE_BG_LOOKS,
} from "@/components/auto-banner/fullEngine";
import { PHOTO_LOOKS } from "@/components/admin/fullDraft";
import { medicalAdNote, medicalAdWords } from "@/components/auto-banner/medicalAd";
import { situationById } from "@/components/auto-banner/situations";
import {
  WEB_EVENT_LOOK_SWAP,
  isWebEventId,
  webEventHint,
} from "@/components/auto-banner/webEvents";
import {
  WEB_PLACES,
  placeAllows,
  placeRoom,
  webPlaceById,
} from "@/components/auto-banner/webPlaces";
import { widenDataUrl } from "@/lib/auto/widen";
import { isWebLook } from "@/lib/auto/webBanner";
import { INDUSTRIES, type IndustryId } from "@/components/auto-banner/brief";
import { perkLockedMessage, printHqAllowed, watermarkOn } from "@/lib/credits/plans";
import { freeMark } from "@/lib/auto/freeMark";
import { failReasons } from "./reasons";
import { failLog } from "./failLog";
import { readAsset, setSlotSize, slotImage, slotLook } from "@/lib/designs/designs";
import { LOGOS_MAX, pasteLogos } from "@/lib/auto/logoStrip";
import type { SessionUser } from "@/lib/types";
import { WISH_MAX } from "@/components/auto-banner/wish";

/**
 * POST /api/auto/full — 손님 화면의 새 홍보물 한 장 (2026-11-19 사용자 결정 "테스트한 걸 소비자 화면으로").
 * 화면이 그린 밑그림 한 장 + 기법 하나 → 한 장 전체를 광고 그림으로 다시 그리고, 그림 속 글자를 읽어 대조한다.
 * **글자 검사를 통과한 그림만 돌려준다** (2026-11-19 사용자 결정 "검사 있이 통과"): 두 번 그려도 틀리거나 글자를 읽지 못하면
 * 그림을 주지 않고 쓴 쿠폰·크레딧을 돌려준다. 크레딧 = 새 홍보물 쿠폰으로 처음 4장(무료 체험 2장)은 무료, 그 뒤 다시 그리기 150.
 */
const PER_IP_PER_DAY = 80;
const GLOBAL_PER_DAY = 3000;
const DAY = 24 * 60 * 60;
const IMAGE = /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/;

const bodySchema = z.object({
  /** 새 홍보물 쿠폰 (분석 때 받은 것) */
  ticket: z.string().max(60).optional(),
  /**
   * 쿠폰 칸으로 무료일 때만 그린다 (P-008 R3 2026-11-25): 칸이 0 이면 크레딧을 빼지 않고 409 + rendersLeft 0.
   * 화면은 "다시 만들기" 등을 먼저 이렇게 보내고, 409 면 버튼에 "1번 사용"을 붙여 다시 누르게 한다 (표시 없이 150 이 빠지던 것)
   */
  ticketOnly: z.boolean().default(false),
  image: z.string().max(7_000_000).regex(IMAGE),
  // 격자 카탈로그는 칸마다 이름·가격이 따로 들어가 글이 많다 (2026-11-22, 6칸 = 12줄 + 제목·가게)
  texts: z.array(z.string().trim().min(1).max(60)).min(1).max(18),
  // 새 디자인 넷 + 예전 디자인 셋 (예전에 만든 것의 다른 디자인 받기)
  // + 카드배너 짜임 (P-031): 관리자 · 무제한만 (빼기 전 403, 손님 카드뉴스는 대화 화면이 코드로 그림)
  look: z.enum([...ALL_CUSTOMER_LOOKS, ...CARD_LOOKS]),
  aspect: z.enum(FULL_ASPECTS),
  /**
   * 웹배너를 올릴 곳 (P-027, 2026-12-01 대표 "추천대로", webPlaces.ts): 그 곳의 그리는 비율로 그린 뒤(aspect 대신)
   * 더 긴 띠 · 1.5:1 이면 서버가 바탕색으로 이어 늘린다. 반반 · 풀 사진은 늘리는 크기에서 거절 (빼기 전)
   */
  place: z.enum(WEB_PLACES.map((p) => p.id) as [string, ...string[]]).optional(),
  layout: z.enum(DRAFT_LAYOUT_IDS as [DraftLayout, ...DraftLayout[]]).default("left"),
  subject: z.string().trim().max(200).default(""),
  focus: z.string().trim().max(200).default(""),
  industry: z.string().trim().max(60).default(""),
  price: z.string().trim().max(14).default(""),
  was: z.string().trim().max(14).default(""),
  /** 사장님 상품 사진 (매거진 커버·감성 사진에서 그 상품을 그대로 다시 그림) */
  photo: z
    .string()
    .max(7_000_000)
    .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
    .optional(),
  /** 사진 먼저로 고른 장면 사진 (2026-11-25): 사진 계열 디자인은 배경을 지우지 않고 그대로 */
  photoScene: z.boolean().default(false),
  bigWord: z
    .string()
    .trim()
    .max(14)
    .regex(/^[A-Za-z]*$/)
    .default(""),
  /** 상황별 홍보물 (2026-11-20): 상황 id — 화면이 보낸 값은 id 만 믿고 주인공·규칙은 서버의 상황 표에서 읽는다 */
  situation: z.string().trim().max(40).default(""),
  /** 사장님이 적은 줄 (상황 칸 값·혜택·기간) — 그림에 한 번만 나와야 한다. 넣을 글(texts) 안에 있는 것만 쓴다 */
  once: z.array(z.string().trim().max(40)).max(6).default([]),
  /** 디자인 요청 (2026-12-04 대표, 사장님 말 그대로 — 그림 지시에만) */
  wish: z.string().trim().max(WISH_MAX).default(""),
  /** 주문서 업종 (2026-11-22 리서치 업종 규칙: 주인공·팔레트·글꼴·크기 순서) */
  industryId: z.enum(INDUSTRIES.map((i) => i.id) as [IndustryId, ...IndustryId[]]).optional(),
  /** 몇 번째 칸 (다시 받기면 더 큼) — 칸마다 팔레트·사진 방향을 돌림 */
  variant: z.number().int().min(0).max(999).default(0),
  /** 격자 카탈로그 칸 (메뉴 이름·가격) — 넣을 글(texts)에 있는 것만 쓴다 */
  items: z
    .array(
      z.object({ name: z.string().trim().min(1).max(24), price: z.string().trim().min(1).max(14) }),
    )
    .max(6)
    .default([]),
  /** 수정 화면 "이 크기로 다시 그리기" (P-016) — 결제 전엔 인쇄용 고화질을 쓸 수 있는 등급만 (P-018 A1: 예전엔 화면에서만 잠금) */
  resize: z.boolean().default(false),
  /** 가게 이름 (글자 검사에서 떨어진 까닭을 "가게 이름 글자가 다르게 나왔어요"로 알려 주려고, P-018 B10) */
  shop: z.string().trim().max(40).default(""),
  /**
   * 고쳐 그리기 (P-018 C13): 글 고치기 · 이 크기로 다시 그리기가 그 시안의 지금 그림을 고친다 (새로 디자인하지 않음).
   * 그림은 화면이 보내지 않는다 — 서버가 그 손님 디자인의 시안 칸에서 읽는다 (아무 주소나 내려받지 않게 · 주인 확인, 팀장 결정).
   * texts = 그 그림을 만든 글, aspect = 그 그림의 비율. 무료 체험이면 무시하고 새로 그린다
   */
  /**
   * 아래 로고 줄 (2026-12-08 대표 "로고 줄 진행해줘"): 사장님이 올린 기관 · 후원 로고 (data URL) 또는 이 손님 디자인에 저장된 로고 주소.
   * 그림 AI 는 맨 아래 띠를 비워 두고, 다 그린 뒤 서버가 원본 로고를 붙인다 (logoStrip.ts)
   */
  logos: z
    .array(
      z.union([
        z
          .string()
          .max(1_500_000)
          .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
        z
          .string()
          .regex(/^\/api\/designs\/[A-Za-z0-9_-]{6,40}\/asset\/[a-f0-9]{16}\.(?:jpg|png|webp)$/),
      ]),
    )
    .max(LOGOS_MAX)
    .optional(),
  revise: z
    .object({
      designId: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/),
      slot: z.number().int().min(0).max(9),
      texts: z.array(z.string().trim().min(1).max(60)).min(1).max(18),
      aspect: z.enum(FULL_ASPECTS).optional(),
      /** 말로 고치기 (2026-12-02 대표 — 수정 화면은 글자 고치기 · 말로 고치기만): "배경을 더 밝게" 같은 사장님 요청 */
      instruction: z.string().trim().max(200).optional(),
      /** 새 배경 사진 (2026-12-07 대표 "배경 사진이나 색깔도 내가 선택하고" — 시안을 누르면 고르는 카드 B안): 사장님이 올린 사진을 그 시안의 바탕으로 */
      photo: z
        .string()
        .max(4_000_000)
        .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
        .optional(),
    })
    .optional(),
  /**
   * 두 시안 합치기 (P-024, 약속 docs/agents/round1/P-024-merge.md): 같은 디자인의 bgSlot 시안 = 바탕, textSlot 시안 = 글자 짜임.
   * 그림은 서버가 두 칸에서 읽는다(revise 처럼). 바탕 칸은 MERGE_BG_LOOKS 디자인만, 무료 체험은 안 됨 — 둘 다 빼기 전에 거절
   */
  merge: z
    .object({
      designId: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/),
      bgSlot: z.number().int().min(0).max(9),
      textSlot: z.number().int().min(0).max(9),
    })
    .optional(),
  /** 따라 그리기 (P-024): "다른 시안 2개"가 고른 시안의 배경(bg, 그림을 참고로) · 색(color, 뽑은 색만)을 따름. 못 읽으면 · 무료 체험이면 말없이 무시 */
  /**
   * 카드배너 묶음 (P-031 ①, 계약 2026-12-01): 안쪽 장이 따를 표지 = 같은 손님 디자인의 칸 (그림은 서버가 읽음, prefer 와 같은 원칙).
   * 카드 짜임에만 · 4:5 · 1:1 만, 칸이 없으면 404 — 셋 다 빼기 전. 무료 체험이면 색 값만
   */
  series: z
    .object({
      designId: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/),
      slot: z.number().int().min(0).max(9),
    })
    .optional(),
  prefer: z
    .object({
      designId: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/),
      slot: z.number().int().min(0).max(9),
      aspects: z
        .array(z.enum(["bg", "color"]))
        .min(1)
        .max(2),
    })
    .optional(),
});

const asDataUrl = (img: { buf: Buffer; type: string }) =>
  `data:${img.type};base64,${img.buf.toString("base64")}`;

/** 합치기 두 칸 그림 — 빼기 전에 확인 (무료 체험 · 같은 칸 · 바탕 디자인 · 그림 없음) */
async function mergeSources(
  user: SessionUser,
  m: { designId: string; bgSlot: number; textSlot: number },
): Promise<Merge> {
  const status = await getCreditStatus(user);
  if (!status.unlimited && watermarkOn(status.plan))
    throw new HttpError(403, "plan_not_allowed", "합치기는 유료 전용이에요.");
  if (m.bgSlot === m.textSlot)
    throw new HttpError(400, "invalid_request", "서로 다른 두 시안을 골라 주세요.");
  const look = await slotLook(user, m.designId, m.bgSlot);
  if (!look || !MERGE_BG_LOOKS.has(look))
    throw new HttpError(400, "invalid_request", "사진 디자인 시안만 배경으로 쓸 수 있어요.");
  const [bg, text] = await Promise.all([
    slotImage(user, m.designId, m.bgSlot),
    slotImage(user, m.designId, m.textSlot),
  ]);
  if (!bg || !text) throw new HttpError(404, "not_found", "이 시안을 찾을 수 없어요.");
  return { bg: asDataUrl(bg), text: asDataUrl(text) };
}

/**
 * 따라 그리기 참고 — 그 칸을 못 읽으면(남의 디자인 · 그림 없음) 보통처럼 그린다.
 * "배경이 좋아"는 사진 디자인을 그릴 때만: 단색 바탕 디자인(컬러 블록 · 미니멀 등)은 기법 배경이 이긴다 (2026-11-28 cea0fce 와 같은 부딪힘)
 */
async function preferSource(
  user: SessionUser,
  p: { designId: string; slot: number; aspects: ("bg" | "color")[] },
  look: string,
): Promise<Prefer | undefined> {
  const bg = p.aspects.includes("bg") && LOOK_FAMILY[look as keyof typeof LOOK_FAMILY] === "photo";
  if (!bg && !p.aspects.includes("color")) return undefined;
  const img = await slotImage(user, p.designId, p.slot).catch(() => null);
  if (!img) return undefined;
  const colors = p.aspects.includes("color") ? await topColors(img.buf).catch(() => []) : [];
  const out: Prefer = {
    ...(bg ? { image: asDataUrl(img) } : {}),
    ...(colors.length ? { colors } : {}),
  };
  return out.image || out.colors ? out : undefined;
}

/**
 * 한 번만 나와야 하는 줄 (repeatProblems once): 화면이 보낸 사장님 줄 가운데 넣을 글에 있는 것.
 * 웹배너 틀은 가게 이름 서명도 다시 넣지 않으니 가게 이름을 뺀 모든 줄 (P-027 시험 2026-12-01: 날짜 줄이 두 번 나와도 통과했음)
 */
function onceLines(body: {
  texts: string[];
  once: string[];
  look: string;
  shop: string;
}): string[] {
  const given = body.once.filter((o) => body.texts.some((t) => t.includes(o)));
  // 카드배너 짜임도 가게 이름 서명을 다시 넣지 않는다 (P-031, cardLooks mustTextsLine 서명 없음)
  if (!isWebLook(body.look) && !isCardLook(body.look)) return given;
  // 다른 줄이 품고 있거나 다른 줄을 품은 줄("1+1" ↔ "머그컵 1+1")은 빼야 한 번만 쓴 것을 두 번으로 세지 않는다
  const flat = (t: string) => t.replace(/\s+/g, "");
  const alone = body.texts.filter(
    (t) =>
      t.trim() !== body.shop.trim() &&
      !body.texts.some((o) => o !== t && (flat(o).includes(flat(t)) || flat(t).includes(flat(o)))),
  );
  return [...new Set([...given, ...alone])].slice(0, 12);
}

export const maxDuration = 240;

/** 로고 파일 읽기: data URL 은 그대로, 저장 주소는 이 손님 저장소에서만 (경로가 그 uid 아래라 남의 파일은 못 읽음) */
async function logoBuffers(user: SessionUser, logos: string[]): Promise<Buffer[]> {
  const out = await Promise.all(
    logos.map(async (l) => {
      const d = /^data:image\/[a-z]+;base64,([A-Za-z0-9+/=]+)$/.exec(l);
      if (d) return Buffer.from(d[1], "base64");
      const a =
        /^\/api\/designs\/([A-Za-z0-9_-]{6,40})\/asset\/([a-f0-9]{16}\.(?:jpg|png|webp))$/.exec(l);
      return a ? ((await readAsset(user, a[1], a[2]).catch(() => null))?.buf ?? null) : null;
    }),
  );
  return out.filter((b): b is Buffer => b !== null);
}

export async function POST(request: Request) {
  let charge: Charge | null = null;
  let look = "";
  // 실제 원가 계량 (2026-11-24): 글자 검사에서 떨어진 그림·다시 그린 그림·오류 난 요청도 센다. 관리자 응답에 싣고, 통계에는 모두 저장
  const meter = newMeter();
  let costDone = false;
  let ticket: string | undefined;
  // 422·오류 한 줄 로그용 (값 없이 종류·개수만, failLog.ts)
  let aspect = "";
  let revised = false;
  const user = await requireApiUser().catch((e) => e as Error);
  // 남은 쿠폰 칸 수를 응답에 싣는다 (P-008 R3: 화면이 "다시 만들기"에 "1번 사용"을 미리 붙이려고). 못 읽으면 null
  const left = async () => ({
    rendersLeft:
      user instanceof Error ? null : await ticketRendersLeft(user, ticket).catch(() => null),
  });
  try {
    if (user instanceof Error) throw user;
    const body = await readJson(request, bodySchema);
    // 웹배너 이벤트에 안 맞는 디자인은 바꿔 그린다 (스티커 → 컬러 블록, webEvents WEB_EVENT_LOOK_SWAP)
    if (isWebEventId(body.situation))
      body.look = (WEB_EVENT_LOOK_SWAP[body.look] as typeof body.look | undefined) ?? body.look;
    if (!isImageConfigured())
      return jsonError(503, "not_implemented", "그림 기능이 아직 연결되지 않았어요.");
    const sit = situationById(body.situation);
    // 사람 소개는 사장님 사진 필수 (지어낸 얼굴로 실제 사람을 소개하지 않게, 사용자 결정 2026-11-20)
    if (sit?.photoRequired && !body.photo)
      throw new HttpError(400, "invalid_request", "소개할 분의 사진을 올려 주세요.");
    // 의료광고에 쓸 수 없는 표현은 빼기 전에 막는다 (2026-12-04 병원 열림)
    const bannedWords = body.industryId === "clinic" ? medicalAdWords(body.texts.join("\n")) : [];
    if (bannedWords.length) throw new HttpError(400, "invalid_request", medicalAdNote(bannedWords));
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([
      rateLimit(`autofull:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("autofull:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!perIp.ok || !global.ok)
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 만들 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.",
      );

    if (body.resize) {
      const status = await getCreditStatus(user);
      if (!status.unlimited && !printHqAllowed(status.plan))
        throw new HttpError(403, "plan_not_allowed", perkLockedMessage("printHq"));
    }
    // 카드배너 (P-031): 손님에게 열기 전엔 관리자 · 무제한만, 크기는 인스타 4:5 · 1:1, 묶음 표지는 카드 짜임에만 — 모두 빼기 전
    const card = isCardLook(body.look);
    if (card && user.role !== "manager" && !(await getCreditStatus(user)).unlimited)
      throw new HttpError(403, "plan_not_allowed", "카드배너는 준비 중이에요.");
    if (card && body.aspect !== "4:5" && body.aspect !== "1:1")
      throw new HttpError(400, "invalid_request", "카드배너는 4:5 · 1:1 크기만 그릴 수 있어요.");
    if (body.series && !card)
      throw new HttpError(400, "invalid_request", "묶음 표지는 카드배너 안쪽 장에만 쓸 수 있어요.");
    const coverImg = body.series
      ? await slotImage(user, body.series.designId, body.series.slot)
      : null;
    if (body.series && !coverImg) throw new HttpError(404, "not_found", "표지를 찾을 수 없어요.");
    const place = webPlaceById(body.place);
    if (place && !placeAllows(place, body.look))
      throw new HttpError(400, "invalid_request", "이 크기에서는 고를 수 없는 디자인이에요.");
    const drawAspect = place?.draw ?? body.aspect;
    // 합치기는 빼기 전에 확인하고 두 칸 그림을 읽어 둔다 (P-024)
    const merge = body.merge ? await mergeSources(user, body.merge) : undefined;
    ticket = body.ticket;
    charge = await chargeCredits(user, "redraw", body.ticket, { ticketOnly: body.ticketOnly });
    look = body.look;
    const photo = PHOTO_LOOKS.includes(body.look) ? body.photo : undefined;
    // 고쳐 그리기: 무료 체험(표시 박힌 그림)은 쓰지 않는다 · 저장된 그림이 없으면 예전처럼 새로 (주인이 아니면 slotImage 가 404 → 돌려줌)
    const trialPlan = !charge.status.unlimited && watermarkOn(charge.status.plan);
    const prev =
      body.revise && !trialPlan
        ? await slotImage(user, body.revise.designId, body.revise.slot)
        : null;
    const revise =
      body.revise && prev
        ? {
            image: `data:${prev.type};base64,${prev.buf.toString("base64")}`,
            texts: body.revise.texts,
            aspect: body.revise.aspect,
            instruction: body.revise.instruction,
            ...(body.revise.photo ? { photo: body.revise.photo } : {}),
          }
        : undefined;
    const prefer =
      body.prefer && !trialPlan && !merge
        ? await preferSource(user, body.prefer, body.look)
        : undefined;
    // 묶음 표지: 참고 그림 + 뽑은 색 (무료 체험은 표시 박힌 그림이라 색만)
    const series = coverImg
      ? {
          ...(trialPlan ? {} : { image: asDataUrl(coverImg) }),
          colors: await topColors(coverImg.buf).catch(() => []),
        }
      : undefined;
    const taste =
      revise || merge ? "" : tasteLine((await getTaste(user).catch(() => EMPTY_TASTE)).picks);
    aspect = drawAspect;
    revised = Boolean(revise);
    const logos = body.logos?.length ? await logoBuffers(user, body.logos) : [];
    const out = await withMeter(meter, () =>
      fullRender({
        logoBand: logos.length > 0,
        image: body.image,
        texts: body.texts,
        art: "collage",
        subject: body.subject,
        focus: body.focus,
        wish: body.wish,
        industry: body.industry,
        aspect: drawAspect,
        room: placeRoom(place),
        layout: body.layout,
        price: body.price,
        was: body.was,
        look: body.look,
        photo,
        /* 큰 배경 영문은 카페 매거진 커버에만 (2026-11-25 사용자 "장식 영문은 기본으로 빼") */ bigWord:
          body.look === "studio" && body.industryId === "cafe" ? body.bigWord : "",
        items: ITEM_LOOKS.has(body.look)
          ? body.items.filter((it) => body.texts.includes(it.name) && body.texts.includes(it.price))
          : [],
        situation: sit
          ? { id: sit.id, label: sit.label, hero: sit.hero }
          : webEventHint(body.situation),
        photoScene:
          Boolean(photo) &&
          body.photoScene &&
          (LOOK_FAMILY as Record<string, string>)[body.look] === "photo",
        series,
        industryId: body.industryId,
        variant: body.variant,
        once: onceLines(body),
        revise,
        merge,
        prefer,
        taste,
      }),
    );
    const cost = user.role === "manager" ? { cost: meterSummary(meter) } : {};
    costDone = true;
    await recordCost(user, "full", meter, !out.checked || !out.textOk ? "fail" : "ok", body.look);
    if (!out.checked || !out.textOk) {
      const refund = { credits: charge.credits, ticket: Boolean(charge.ticket) };
      const refunded = await refundCredits(user, charge);
      console.warn(
        "[auto/full] 422",
        JSON.stringify(
          failLog({
            stage: "text_check",
            uid: user.uid,
            look: body.look,
            aspect,
            revise: revised,
            tries: out.tries,
            checked: out.checked,
            missing: out.missing,
            extraNumbers: out.extraNumbers,
            priceIssues: out.priceIssues,
            readError: out.readError,
            refunded,
            refund,
          }),
        ),
      );
      charge = null;
      // 관리자에게만 탈락 이유를 같이 준다 (2026-11-20 예시 그림 시험: 휴무 안내가 계속 떨어지는 이유를 보려고). 손님 화면에는 안 나감
      const detail =
        user.role === "manager"
          ? {
              detail: {
                readError: out.readError ?? "",
                missing: out.missing,
                extraNumbers: out.extraNumbers,
                priceIssues: out.priceIssues,
                seen: out.seen.slice(0, 30),
              },
            }
          : {};
      // 손님에게도 짧은 까닭 종류 (P-018 B10). 읽은 글·검사 줄 전체(detail)는 위처럼 관리자에게만
      const reasons = failReasons(out, { shop: body.shop, price: body.price });
      return NextResponse.json(
        {
          ok: false,
          code: "text_check",
          message: "이 시안은 만들지 못했어요. 쓴 횟수는 돌려드렸어요.",
          reasons,
          ...detail,
          ...cost,
          ...(await left()),
        },
        { status: 422 },
      );
    }
    // 조잡한 AI 디자인 신호 (자동 검사 1단계 — 기록만, 손님 화면은 그대로. 관리자에게만 결과에 같이 준다)
    if (out.tells) await recordTells(out.tells, body.look);
    const tellsOut = user.role === "manager" && out.tells ? { tells: out.tells } : {};
    // 무료 체험은 서버가 표시를 박아서 준다 (2026-11-25: 긴 변 1600 · 가운데 PROMO. — 깨끗한 원본은 무료 체험에 나가지 않음)
    const free = !charge.status.unlimited && watermarkOn(charge.status.plan);
    // 올릴 곳 크기로 바탕색 이어 늘리기 (P-027 팀장 결정 1번: 0원 · 글자는 다시 그리지 않아 검사도 그대로) → 그 뒤에 무료 체험 표시
    const drawn = place?.out ? await widenDataUrl(out.image, place.out) : out.image;
    // 아래 로고 줄: 비워 둔 띠에 원본 로고를 붙인다 (글자 검사 뒤 · 무료 체험 표시 전)
    const withLogos = logos.length ? await pasteLogos(drawn, logos).catch(() => drawn) : drawn;
    const image = free ? await freeMark(withLogos) : withLogos;
    // 이 크기로 다시 그리기(돈 낸 다른 크기)는 원본 디자인의 그 칸에 바로 남긴다 — 수정 화면을 [완료] 없이 떠나도 디자인 화면 "다른 크기"에서 찾게 (2026-11-28 팀장)
    if (body.resize && body.revise && !free) {
      const m = /^data:image\/[a-z]+;base64,([A-Za-z0-9+/=]+)$/.exec(image);
      if (m)
        await setSlotSize(
          user,
          body.revise.designId,
          body.revise.slot,
          body.aspect,
          Buffer.from(m[1], "base64"),
        ).catch((e) =>
          console.warn(
            "[auto/full] 다른 크기 저장 못 함",
            e instanceof Error ? e.constructor.name : "error",
          ),
        );
    }
    return NextResponse.json({
      ok: true,
      image,
      ...tellsOut,
      ...(free ? { marked: true } : {}),
      ...(series ? { series: series.image ? "image" : "colors" } : {}),
      ...creditsForResponse(charge),
      ...cost,
      ...(await left()),
    });
  } catch (err) {
    // ticketOnly 인데 쿠폰 칸이 없음 (P-008 R3): 그리지도 빼지도 않았다 → 원가 기록 없이 409 + 남은 칸 0
    if (err instanceof HttpError && err.status === 409 && !charge)
      return NextResponse.json(
        { ok: false, code: err.code, message: err.message, rendersLeft: 0 },
        { status: 409 },
      );
    const refunded = Boolean(charge);
    if (!costDone)
      await recordCost(user instanceof Error ? null : user, "full", meter, "err", look);
    const refundOk = charge && !(user instanceof Error) ? await refundCredits(user, charge) : null;
    // 오류 한 줄 (쿠폰 없음 409 는 위에서 끝남). 손님 탓 오류(4xx HttpError)는 남기지 않는다
    if (!(err instanceof HttpError && err.status < 500))
      console.warn(
        "[auto/full] error",
        JSON.stringify(
          failLog({
            stage: "error",
            uid: user instanceof Error ? null : user.uid,
            look,
            aspect,
            revise: revised,
            err,
            refunded: refundOk,
            refund: charge ? { credits: charge.credits, ticket: Boolean(charge.ticket) } : null,
          }),
        ),
      );
    if (err instanceof HttpError) return handleRouteError(err);
    const code = String(
      (err as { status?: unknown }).status ??
        (err instanceof Error ? err.message.slice(0, 20) : "api"),
    );
    return NextResponse.json(
      {
        ok: false,
        code: "internal_error",
        message: `이 시안은 만들지 못했어요.${refunded ? " 쓴 횟수는 돌려드렸어요." : ""}${errorNote("auto/full", code)}`,
        ...(await left()),
      },
      { status: 502 },
    );
  }
}
