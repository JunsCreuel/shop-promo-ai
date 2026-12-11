import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { recordCost, recordFunnel, recordIndustry, recordTime } from "@/lib/admin/usage";
import {
  chargeCredits,
  creditsForResponse,
  getCreditStatus,
  refundCredits,
  type Charge,
} from "@/lib/credits/credits";
import { isFullSize } from "@/components/auto-banner/fullEngine";
import { REQUEST_KEY, claimOnce, finishOnce, releaseOnce, waitOnce } from "@/lib/credits/once";
import { firestoreOnceStore } from "@/lib/credits/onceStore";

/** 지금 남은 크레딧 (같은 요청 결과를 다시 돌려줄 때 화면 숫자용) */
async function creditsNow(user: SessionUser): Promise<number | null> {
  const s = await getCreditStatus(user).catch(() => null);
  return s && !s.unlimited ? s.balance : null;
}
import type { SessionUser } from "@/lib/types";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { AnalyzeError, analyzeShop, isAiConfigured } from "@/lib/auto/analyze";
import { meterSummary, newMeter, withMeter } from "@/lib/auto/costMeter";
import { fetchPageText, isNaverPlace } from "@/lib/auto/fetchPage";
import { tasteFor } from "@/lib/admin/ratings";
import { INDUSTRIES } from "@/components/auto-banner/brief";
import { PURPOSES } from "@/components/auto-banner/options";
import { situationById } from "@/components/auto-banner/situations";

/**
 * POST /api/auto/analyze — 자동 제작 "AI 담당자" (로그인한 원장님만, 새 디자인 200크레딧 + 첫 설계·사진 쿠폰).
 * 원장님 글 + (가게 홈페이지 주소가 있으면 그 글) + 메뉴판 사진을 Claude 가 읽고 가게 정보·디자인 조건·문구를 돌려준다.
 *
 * 비용·악용 막기:
 * - 비용은 크레딧이 막고, 악용만 막는다: 같은 IP 하루 60번, 사이트 전체 하루 2000번 (Firestore). Firestore 가 안 되면 서버 메모리로라도 센다.
 * - 메뉴판 사진은 3장, 한 장 2.5MB(base64) 까지. 사진은 읽기만 하고 저장하지 않는다.
 * - 다른 사이트에서 몰래 보낸 요청은 readJson 이 막는다.
 */

const IMAGE_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const bodySchema = z.object({
  text: z.string().max(1600),
  chosen: z.string().max(500).default(""),
  images: z.array(z.string().max(2_500_000).regex(IMAGE_RE)).max(3).default([]),
  /** 사장님이 넣은 가게·상품 사진 (작게 줄인 것). 배너에 그대로 들어가므로 AI 가 색감·분위기를 맞춘다 */
  photos: z.array(z.string().max(1_500_000).regex(IMAGE_RE)).max(1).default([]),
  /** 만들기 양식에서 고른 업종·크기·알릴 것 (운영자 평가로 만든 취향 안내를 고르는 데만 씀) */
  industry: z.enum(INDUSTRIES.map((i) => i.id) as [string, ...string[]]).optional(),
  size: z.string().max(20).optional(),
  purpose: z.enum(PURPOSES.map((p) => p.id) as [string, ...string[]]).optional(),
  /** 고른 상황 id (situations.ts). 안내문 상황(2장)이면 크레딧이 적다 — 손님이 보낸 값이라도 장수가 줄 뿐이라 그대로 믿는다 */
  situation: z.string().max(40).optional(),
  /** 만들기 요청 키 (2026-11-19 보안 점검 2번: 같은 키는 한 번만 처리해 크레딧이 두 번 빠지지 않게) */
  requestKey: z.string().regex(REQUEST_KEY).optional(),
});

const PER_IP_PER_DAY = 60;
const GLOBAL_PER_DAY = 2000;
const DAY = 24 * 60 * 60;

// Firestore 가 안 될 때를 대비한 서버 메모리 계수 (서버 한 대 기준)
const memory = new Map<string, { day: string; n: number }>();
function memoryHit(key: string, limit: number): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const cur = memory.get(key);
  const n = cur && cur.day === day ? cur.n + 1 : 1;
  memory.set(key, { day, n });
  if (memory.size > 5000) memory.clear();
  return n <= limit;
}

const URL_RE = /https?:\/\/[^\s,]+|(?:naver\.me|m?\.?place\.naver\.com|map\.naver\.com)\/[^\s,]+/i;

export async function POST(request: Request) {
  let user: SessionUser | null = null;
  let charge: Charge | null = null;
  // 이 요청이 요청 키를 새로 맡았는지 (실패하면 풀어 줘서 다시 시도할 수 있게)
  let claimedKey: string | null = null;
  // 실제 원가 계량 (2026-11-24): 관리자 응답에 싣고, 통계에는 모두 저장 (오류 난 요청도)
  const meter = newMeter();
  let costDone = false;
  try {
    user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return jsonError(503, "not_implemented", "아직 연결되지 않았어요.");

    const ip = clientIpFrom(request.headers);
    const okMem = memoryHit(`ip:${ip}`, PER_IP_PER_DAY) && memoryHit("global", GLOBAL_PER_DAY);
    const [perIp, global] = await Promise.all([
      rateLimit(`auto:ip:${ip}`, PER_IP_PER_DAY, DAY),
      rateLimit("auto:global", GLOBAL_PER_DAY, DAY),
    ]);
    if (!okMem || !perIp.ok || !global.ok) {
      throw new HttpError(
        429,
        "quota_exceeded",
        "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 써 주세요.",
      );
    }

    // 같은 만들기 요청이 또 오면 다시 차감하지 않는다: 끝났으면 그 결과, 처리 중이면 끝나기를 기다려 같은 결과 (보안 점검 2번)
    if (body.requestKey) {
      const c = await claimOnce(firestoreOnceStore, user.uid, body.requestKey);
      const sameResult = async (r: unknown) =>
        NextResponse.json({ ...(r as object), credits: await creditsNow(user as SessionUser) });
      if (c.state === "done") return sameResult(c.response);
      if (c.state === "pending") {
        const r = await waitOnce(firestoreOnceStore, user.uid, body.requestKey);
        if (r) return sameResult(r);
        return jsonError(
          409,
          "invalid_request",
          "같은 요청을 처리하고 있어요. 잠시 뒤 다시 눌러 주세요.",
        );
      }
      claimedKey = body.requestKey;
    }

    // 가게 홈페이지 주소가 있으면 글을 읽어 온다
    const m = body.text.match(URL_RE);
    const href = m ? (m[0].startsWith("http") ? m[0] : `https://${m[0]}`) : null;
    let page: { url: string; title: string; text: string } | null = null;
    let source: { kind: "naver" | "site"; ok: boolean; reason?: string } | null = null;
    if (href) {
      if (isNaverPlace(href)) source = { kind: "naver", ok: false, reason: "naver" };
      else {
        const r = await fetchPageText(href);
        if (r.ok) {
          page = { url: r.url, title: r.title, text: r.text };
          source = { kind: "site", ok: true };
        } else source = { kind: "site", ok: false, reason: r.reason };
      }
    }

    const toImg = (d: string) => {
      const [, mediaType, data] = d.match(IMAGE_RE)!;
      return { mediaType: mediaType as "image/jpeg" | "image/png" | "image/webp", data };
    };
    const images = body.images.map(toImg);
    const photos = body.photos.map(toImg);

    // 새 엔진 상품(포스터·SNS 피드)은 새 홍보물 = 서로 다른 기법 4장 (무료 체험은 2장), 나머지는 예전 새 디자인 (2026-11-19)
    // 상황별 원가 (2026-11-20): 안내문 상황은 2장 (fullNotice)
    const notice = situationById(body.situation)?.renders === 2;
    const action = isFullSize(body.size)
      ? (await getCreditStatus(user)).plan === "free"
        ? "fullTrial"
        : notice
          ? "fullNotice"
          : "full"
      : "analyze";
    charge = await chargeCredits(user, action);
    const t0 = Date.now();
    // 운영자가 평가한 그 업종의 좋았던 설계·피할 것 (평가가 적으면 빈 글)
    const taste = body.industry
      ? await tasteFor(body.industry, { sizeId: body.size, purpose: body.purpose })
      : "";
    const result = await withMeter(meter, () =>
      analyzeShop({
        text: href ? body.text.replace(m![0], " ").trim() : body.text,
        chosen: body.chosen,
        page,
        images,
        photos,
        taste,
        treatment: body.situation === "clinic-treatment",
      }),
    );
    costDone = true;
    await Promise.all([
      recordTime("analyze", Date.now() - t0),
      result.design.industry ? recordIndustry(user, result.design.industry) : null,
      recordFunnel("analyze", user),
      recordCost(user, "analyze", meter, "ok"),
    ]);
    const payload = { ok: true, result, source, ticket: charge.newTicket ?? null };
    if (claimedKey)
      await finishOnce(firestoreOnceStore, user.uid, claimedKey, payload).catch(() => null);
    return NextResponse.json({
      ...payload,
      ...creditsForResponse(charge),
      ...(user.role === "manager" ? { cost: meterSummary(meter) } : {}),
    });
  } catch (err) {
    // AI 가 실패하면 뺀 크레딧을 돌려주고, 요청 키도 풀어 다시 시도할 수 있게 한다
    if (!costDone) await recordCost(user, "analyze", meter, "err");
    if (user && charge) await refundCredits(user, charge);
    if (user && claimedKey)
      await releaseOnce(firestoreOnceStore, user.uid, claimedKey).catch(() => null);
    if (err instanceof AnalyzeError) {
      return jsonError(
        502,
        "internal_error",
        err.kind === "refusal"
          ? "이 내용으로는 만들 수 없어요. 문장을 바꿔 다시 시도해 주세요."
          : "잠시 답하지 못했어요. 다시 시도해 주세요.",
      );
    }
    return handleRouteError(err);
  }
}
