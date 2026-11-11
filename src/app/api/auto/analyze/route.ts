import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { recordIndustry, recordTime } from "@/lib/admin/usage";
import { chargeCredits, creditsForResponse, refundCredits, type Charge } from "@/lib/credits/credits";
import type { SessionUser } from "@/lib/types";
import { z } from "zod";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { clientIpFrom } from "@/lib/security/clientIp";
import { rateLimit } from "@/lib/security/rateLimit";
import { AnalyzeError, analyzeShop, isAiConfigured } from "@/lib/auto/analyze";
import { fetchPageText, isNaverPlace } from "@/lib/auto/fetchPage";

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
  try {
    user = await requireApiUser();
    const body = await readJson(request, bodySchema);
    if (!isAiConfigured()) return jsonError(503, "not_implemented", "아직 연결되지 않았어요.");

    const ip = clientIpFrom(request.headers);
    const okMem = memoryHit(`ip:${ip}`, PER_IP_PER_DAY) && memoryHit("global", GLOBAL_PER_DAY);
    const [perIp, global] = await Promise.all([rateLimit(`auto:ip:${ip}`, PER_IP_PER_DAY, DAY), rateLimit("auto:global", GLOBAL_PER_DAY, DAY)]);
    if (!okMem || !perIp.ok || !global.ok) {
      throw new HttpError(429, "quota_exceeded", "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 써 주세요.");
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

    charge = await chargeCredits(user, "analyze");
    const t0 = Date.now();
    const result = await analyzeShop({ text: href ? body.text.replace(m![0], " ").trim() : body.text, chosen: body.chosen, page, images, photos });
    await Promise.all([recordTime("analyze", Date.now() - t0), result.design.industry ? recordIndustry(user, result.design.industry) : null]);
    return NextResponse.json({ ok: true, result, source, ticket: charge.newTicket ?? null, ...creditsForResponse(charge) });
  } catch (err) {
    // AI 가 실패하면 뺀 크레딧을 돌려준다
    if (user && charge) await refundCredits(user, charge);
    if (err instanceof AnalyzeError) {
      return jsonError(502, "internal_error", err.kind === "refusal" ? "이 내용으로는 만들 수 없어요. 문장을 바꿔 다시 시도해 주세요." : "잠시 답하지 못했어요. 다시 시도해 주세요.");
    }
    return handleRouteError(err);
  }
}
