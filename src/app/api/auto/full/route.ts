import { NextResponse } from "next/server";
import { errorNote } from "@/lib/errorRef";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { chargeCredits, creditsForResponse, getCreditStatus, refundCredits, ticketRendersLeft, type Charge } from "@/lib/credits/credits";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { FULL_ASPECTS, fullRender } from "@/lib/auto/fullRender";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { recordCost } from "@/lib/admin/usage";
import { DRAFT_LAYOUT_IDS, type DraftLayout } from "@/components/admin/fullDraft";
import { ALL_CUSTOMER_LOOKS, ITEM_LOOKS, LOOK_FAMILY } from "@/components/auto-banner/fullEngine";
import { PHOTO_LOOKS } from "@/components/admin/fullDraft";
import { situationById } from "@/components/auto-banner/situations";
import { INDUSTRIES, type IndustryId } from "@/components/auto-banner/brief";
import { perkLockedMessage, printHqAllowed, watermarkOn } from "@/lib/credits/plans";
import { freeMark } from "@/lib/auto/freeMark";
import { failReasons } from "./reasons";
import { failLog } from "./failLog";
import { setSlotSize, slotImage } from "@/lib/designs/designs";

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
  texts: z.array(z.string().trim().min(1).max(40)).min(1).max(18),
  // 새 디자인 넷 + 예전 디자인 셋 (예전에 만든 것의 다른 디자인 받기)
  look: z.enum(ALL_CUSTOMER_LOOKS),
  aspect: z.enum(FULL_ASPECTS),
  layout: z.enum(DRAFT_LAYOUT_IDS as [DraftLayout, ...DraftLayout[]]).default("left"),
  subject: z.string().trim().max(200).default(""),
  industry: z.string().trim().max(60).default(""),
  price: z.string().trim().max(14).default(""),
  was: z.string().trim().max(14).default(""),
  /** 사장님 상품 사진 (매거진 커버·감성 사진에서 그 상품을 그대로 다시 그림) */
  photo: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).optional(),
  /** 사진 먼저로 고른 장면 사진 (2026-11-25): 사진 계열 디자인은 배경을 지우지 않고 그대로 */
  photoScene: z.boolean().default(false),
  bigWord: z.string().trim().max(14).regex(/^[A-Za-z]*$/).default(""),
  /** 상황별 홍보물 (2026-11-20): 상황 id — 화면이 보낸 값은 id 만 믿고 주인공·규칙은 서버의 상황 표에서 읽는다 */
  situation: z.string().trim().max(40).default(""),
  /** 사장님이 적은 줄 (상황 칸 값·혜택·기간) — 그림에 한 번만 나와야 한다. 넣을 글(texts) 안에 있는 것만 쓴다 */
  once: z.array(z.string().trim().max(40)).max(6).default([]),
  /** 주문서 업종 (2026-11-22 리서치 업종 규칙: 주인공·팔레트·글꼴·크기 순서) */
  industryId: z.enum(INDUSTRIES.map((i) => i.id) as [IndustryId, ...IndustryId[]]).optional(),
  /** 몇 번째 칸 (다시 받기면 더 큼) — 칸마다 팔레트·사진 방향을 돌림 */
  variant: z.number().int().min(0).max(999).default(0),
  /** 격자 카탈로그 칸 (메뉴 이름·가격) — 넣을 글(texts)에 있는 것만 쓴다 */
  items: z.array(z.object({ name: z.string().trim().min(1).max(24), price: z.string().trim().min(1).max(14) })).max(6).default([]),
  /** 수정 화면 "이 크기로 다시 그리기" (P-016) — 결제 전엔 인쇄용 고화질을 쓸 수 있는 등급만 (P-018 A1: 예전엔 화면에서만 잠금) */
  resize: z.boolean().default(false),
  /** 가게 이름 (글자 검사에서 떨어진 까닭을 "가게 이름 글자가 다르게 나왔어요"로 알려 주려고, P-018 B10) */
  shop: z.string().trim().max(40).default(""),
  /**
   * 고쳐 그리기 (P-018 C13): 글 고치기 · 이 크기로 다시 그리기가 그 시안의 지금 그림을 고친다 (새로 디자인하지 않음).
   * 그림은 화면이 보내지 않는다 — 서버가 그 손님 디자인의 시안 칸에서 읽는다 (아무 주소나 내려받지 않게 · 주인 확인, 팀장 결정).
   * texts = 그 그림을 만든 글, aspect = 그 그림의 비율. 무료 체험이면 무시하고 새로 그린다
   */
  revise: z
    .object({
      designId: z.string().regex(/^[A-Za-z0-9_-]{6,40}$/),
      slot: z.number().int().min(0).max(9),
      texts: z.array(z.string().trim().min(1).max(40)).min(1).max(18),
      aspect: z.enum(FULL_ASPECTS).optional(),
    })
    .optional(),
});

export const maxDuration = 240;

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
  const left = async () => ({ rendersLeft: user instanceof Error ? null : await ticketRendersLeft(user, ticket).catch(() => null) });
  try {
    if (user instanceof Error) throw user;
    const body = await readJson(request, bodySchema);
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "그림 기능이 아직 연결되지 않았어요.");
    const sit = situationById(body.situation);
    // 사람 소개는 사장님 사진 필수 (지어낸 얼굴로 실제 사람을 소개하지 않게, 사용자 결정 2026-11-20)
    if (sit?.photoRequired && !body.photo) throw new HttpError(400, "invalid_request", "소개할 분의 사진을 올려 주세요.");
    const ip = clientIpFrom(request.headers);
    const [perIp, global] = await Promise.all([rateLimit(`autofull:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("autofull:global", GLOBAL_PER_DAY, DAY)]);
    if (!perIp.ok || !global.ok) throw new HttpError(429, "quota_exceeded", "오늘 만들 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요.");

    if (body.resize) {
      const status = await getCreditStatus(user);
      if (!status.unlimited && !printHqAllowed(status.plan)) throw new HttpError(403, "plan_not_allowed", perkLockedMessage("printHq"));
    }
    ticket = body.ticket;
    charge = await chargeCredits(user, "redraw", body.ticket, { ticketOnly: body.ticketOnly });
    look = body.look;
    const photo = PHOTO_LOOKS.includes(body.look) ? body.photo : undefined;
    // 고쳐 그리기: 무료 체험(표시 박힌 그림)은 쓰지 않는다 · 저장된 그림이 없으면 예전처럼 새로 (주인이 아니면 slotImage 가 404 → 돌려줌)
    const trialPlan = !charge.status.unlimited && watermarkOn(charge.status.plan);
    const prev = body.revise && !trialPlan ? await slotImage(user, body.revise.designId, body.revise.slot) : null;
    const revise = body.revise && prev ? { image: `data:${prev.type};base64,${prev.buf.toString("base64")}`, texts: body.revise.texts, aspect: body.revise.aspect } : undefined;
    aspect = body.aspect;
    revised = Boolean(revise);
    const out = await withMeter(meter, () => fullRender({ image: body.image, texts: body.texts, art: "collage", subject: body.subject, industry: body.industry, aspect: body.aspect, layout: body.layout, price: body.price, was: body.was, look: body.look, photo, /* 큰 배경 영문은 카페 매거진 커버에만 (2026-11-25 사용자 "장식 영문은 기본으로 빼") */ bigWord: body.look === "studio" && body.industryId === "cafe" ? body.bigWord : "", items: ITEM_LOOKS.has(body.look) ? body.items.filter((it) => body.texts.includes(it.name) && body.texts.includes(it.price)) : [], situation: sit ? { id: sit.id, label: sit.label, hero: sit.hero } : undefined, photoScene: Boolean(photo) && body.photoScene && LOOK_FAMILY[body.look] === "photo", industryId: body.industryId, variant: body.variant, once: body.once.filter((o) => body.texts.some((t) => t.includes(o))), revise }));
    const cost = user.role === "manager" ? { cost: meterSummary(meter) } : {};
    costDone = true;
    await recordCost(user, "full", meter, !out.checked || !out.textOk ? "fail" : "ok", body.look);
    if (!out.checked || !out.textOk) {
      const refund = { credits: charge.credits, ticket: Boolean(charge.ticket) };
      const refunded = await refundCredits(user, charge);
      console.warn("[auto/full] 422", JSON.stringify(failLog({ stage: "text_check", uid: user.uid, look: body.look, aspect, revise: revised, tries: out.tries, checked: out.checked, missing: out.missing, extraNumbers: out.extraNumbers, priceIssues: out.priceIssues, readError: out.readError, refunded, refund })));
      charge = null;
      // 관리자에게만 탈락 이유를 같이 준다 (2026-11-20 예시 그림 시험: 휴무 안내가 계속 떨어지는 이유를 보려고). 손님 화면에는 안 나감
      const detail = user.role === "manager" ? { detail: { readError: out.readError ?? "", missing: out.missing, extraNumbers: out.extraNumbers, priceIssues: out.priceIssues, seen: out.seen.slice(0, 30) } } : {};
      // 손님에게도 짧은 까닭 종류 (P-018 B10). 읽은 글·검사 줄 전체(detail)는 위처럼 관리자에게만
      const reasons = failReasons(out, { shop: body.shop, price: body.price });
      return NextResponse.json({ ok: false, code: "text_check", message: "이 시안은 만들지 못했어요. 쓴 횟수는 돌려드렸어요.", reasons, ...detail, ...cost, ...(await left()) }, { status: 422 });
    }
    // 무료 체험은 서버가 표시를 박아서 준다 (2026-11-25: 긴 변 1600 · 가운데 PROMO. — 깨끗한 원본은 무료 체험에 나가지 않음)
    const free = !charge.status.unlimited && watermarkOn(charge.status.plan);
    const image = free ? await freeMark(out.image) : out.image;
    // 이 크기로 다시 그리기(돈 낸 다른 크기)는 원본 디자인의 그 칸에 바로 남긴다 — 수정 화면을 [완료] 없이 떠나도 디자인 화면 "다른 크기"에서 찾게 (2026-11-28 팀장)
    if (body.resize && body.revise && !free) {
      const m = /^data:image\/[a-z]+;base64,([A-Za-z0-9+/=]+)$/.exec(image);
      if (m) await setSlotSize(user, body.revise.designId, body.revise.slot, body.aspect, Buffer.from(m[1], "base64")).catch((e) => console.warn("[auto/full] 다른 크기 저장 못 함", e instanceof Error ? e.constructor.name : "error"));
    }
    return NextResponse.json({ ok: true, image, ...(free ? { marked: true } : {}), ...creditsForResponse(charge), ...cost, ...(await left()) });
  } catch (err) {
    // ticketOnly 인데 쿠폰 칸이 없음 (P-008 R3): 그리지도 빼지도 않았다 → 원가 기록 없이 409 + 남은 칸 0
    if (err instanceof HttpError && err.status === 409 && !charge) return NextResponse.json({ ok: false, code: err.code, message: err.message, rendersLeft: 0 }, { status: 409 });
    const refunded = Boolean(charge);
    if (!costDone) await recordCost(user instanceof Error ? null : user, "full", meter, "err", look);
    const refundOk = charge && !(user instanceof Error) ? await refundCredits(user, charge) : null;
    // 오류 한 줄 (쿠폰 없음 409 는 위에서 끝남). 손님 탓 오류(4xx HttpError)는 남기지 않는다
    if (!(err instanceof HttpError && err.status < 500)) console.warn("[auto/full] error", JSON.stringify(failLog({ stage: "error", uid: user instanceof Error ? null : user.uid, look, aspect, revise: revised, err, refunded: refundOk, refund: charge ? { credits: charge.credits, ticket: Boolean(charge.ticket) } : null })));
    if (err instanceof HttpError) return handleRouteError(err);
    const code = String((err as { status?: unknown }).status ?? (err instanceof Error ? err.message.slice(0, 20) : "api"));
    return NextResponse.json({ ok: false, code: "internal_error", message: `이 시안은 만들지 못했어요.${refunded ? " 쓴 횟수는 돌려드렸어요." : ""}${errorNote("auto/full", code)}`, ...(await left()) }, { status: 502 });
  }
}
