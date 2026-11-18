import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { FINISH_MODELS, FINISH_STYLES, LAB_MODELS, finishPrompt, labPrompt, runFinish, runLab, type FinishModel, type FinishStyle, type LabModel } from "@/lib/auto/posterLab";
import { FULL_ARTS, FULL_ASPECTS, FULL_LOOKS, PHOTO_LOOKS, fullRender, type FullArt } from "@/lib/auto/fullRender";
import { isStockConfigured, searchStock, stockPhoto } from "@/lib/auto/stock";
import { DRAFT_LAYOUT_IDS, type DraftLayout } from "@/components/admin/fullDraft";

/**
 * POST /api/admin/lab — 포스터 시험 (관리자만, 크레딧 없음, 하루 30번)
 *   기본: 글씨까지 이미지 AI 가 통째로 그리기
 *   mode "finish": 브라우저가 그린 3D 밑그림을 이미지 AI 가 고급 3D 렌더로 마무리
 *   mode "full": 평평한 밑그림 한 장 전체를 이미지 AI 가 광고 이미지로 다시 그리고 글자를 읽어 대조 (2026-11-17 전체 렌더 시험)
 *     look = 사진 조건 (2026-11-18, now·A plain·B owner·C stock·D real), B 는 photo(올린 사진), C 는 stockId(고른 스톡 사진)
 *   mode "stock": 스톡 사진(Pexels) 찾기 — 후보 작은 그림 몇 장 (렌더 횟수와 따로 하루 100번)
 */
const s = (n: number) => z.string().trim().max(n).default("");
const bodySchema = z.object({
  brief: z.object({
    shop: z.string().trim().min(1).max(40),
    industry: s(60),
    headline: z.string().trim().min(1).max(40),
    sub: s(60),
    points: z.array(z.string().trim().max(30)).max(4).default([]),
    menus: z.array(z.string().trim().max(40)).max(4).default([]),
    offer: s(30),
    period: s(30),
    phone: s(20),
    mood: s(60),
  }),
  aspect: z.enum(["9:16", "3:4", "1:1"]),
  models: z.array(z.enum(Object.keys(LAB_MODELS) as [LabModel, ...LabModel[]])).min(1).max(2),
  count: z.number().int().min(1).max(2).default(2),
});

const finishSchema = z.object({
  mode: z.literal("finish"),
  /** 3D 밑그림 (X배너 윗부분 9:16, 브라우저가 그린 것) */
  image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/),
  /** 밑그림에 입체 글자로 들어 있는 글 (그대로 지키라고 알려 준다) */
  texts: z.array(z.string().trim().min(1).max(30)).min(1).max(5),
  style: z.enum(Object.keys(FINISH_STYLES) as [FinishStyle, ...FinishStyle[]]),
  industry: s(60),
  models: z.array(z.enum(Object.keys(FINISH_MODELS) as [FinishModel, ...FinishModel[]])).min(1).max(2),
  /** 등장 인물 (있으면 업종 소품 자리에 그려 넣는다) · 그리는 느낌 */
  person: s(120),
  personLook: z.enum(["3d", "real"]).default("3d"),
});

const fullSchema = z.object({
  mode: z.literal("full"),
  /** 평평한 밑그림 (브라우저가 그린 것, 글자 내용·자리만 잡음) */
  image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/),
  /** 밑그림에 들어 있는 글 전부 (그림 속 글자와 대조한다) */
  texts: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
  art: z.enum(Object.keys(FULL_ARTS) as [FullArt, ...FullArt[]]),
  aspect: z.enum(FULL_ASPECTS),
  /** 밑그림 배치 (주인공 자리를 지시문에 알려 준다) */
  layout: z.enum(DRAFT_LAYOUT_IDS as [DraftLayout, ...DraftLayout[]]).default("left"),
  /** 주인공으로 그릴 것 (설명) · 업종 */
  subject: s(200),
  industry: s(60),
  /** 판매가 · 정가 (가격 줄 지시와 검사용, texts 안에도 들어 있음) */
  price: s(14),
  was: s(14),
  /** 사진 조건 (2026-11-18) */
  look: z.enum(FULL_LOOKS).default("now"),
  /** B: 주인공으로 쓸 진짜 사진 (브라우저가 줄여 보냄) */
  photo: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).optional(),
  /** C: 고른 스톡 사진 번호 (서버가 받아 온다) */
  stockId: z.number().int().positive().optional(),
});

const stockSchema = z.object({ mode: z.literal("stock"), query: z.string().trim().min(1).max(80) });

export const maxDuration = 240;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser("manager");
    const body = await readJson(request, z.union([stockSchema, fullSchema, finishSchema, bodySchema]));
    if ("mode" in body && body.mode === "stock") {
      if (!isStockConfigured()) return jsonError(503, "not_implemented", "스톡 사진 키(PEXELS_API_KEY)가 콘솔에 없어요.");
      const sl = await rateLimit(`adminlab:stock:${user.uid}`, 100, 24 * 60 * 60);
      if (!sl.ok) throw new HttpError(429, "quota_exceeded", "오늘 스톡 사진 찾기 횟수를 다 썼어요.");
      try {
        return NextResponse.json({ ok: true, photos: await searchStock(body.query) });
      } catch (e) {
        throw new HttpError(502, "internal_error", `스톡 사진을 찾지 못했어요 (원인 코드 ${String((e as { status?: unknown }).status ?? "api")})`);
      }
    }
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "사진 기능이 아직 연결되지 않았어요.");
    const limit = await rateLimit(`adminlab:${user.uid}`, 30, 24 * 60 * 60);
    if (!limit.ok) throw new HttpError(429, "quota_exceeded", "오늘 시험 횟수를 다 썼어요.");
    if ("mode" in body && body.mode === "full") {
      // 진짜 사진 (B 올린 사진 · C 고른 스톡 사진). 없으면 그 조건은 쓸 수 없다
      let photo: string | undefined;
      if (PHOTO_LOOKS.includes(body.look)) {
        if (body.look === "stock") {
          if (!body.stockId) throw new HttpError(400, "invalid_request", "스톡 사진을 먼저 골라 주세요.");
          if (!isStockConfigured()) return jsonError(503, "not_implemented", "스톡 사진 키(PEXELS_API_KEY)가 콘솔에 없어요.");
          photo = (await stockPhoto(body.stockId).catch(() => null)) ?? undefined;
          if (!photo) throw new HttpError(502, "internal_error", "고른 스톡 사진을 받지 못했어요.");
        } else {
          if (!body.photo) throw new HttpError(400, "invalid_request", "주인공으로 쓸 사진을 먼저 올려 주세요.");
          photo = body.photo;
        }
      }
      try {
        const out = await fullRender({ image: body.image, texts: body.texts, art: body.art, subject: body.subject, industry: body.industry, aspect: body.aspect, layout: body.layout, price: body.price, was: body.was, look: body.look, photo });
        return NextResponse.json({ ok: true, ...out });
      } catch (e) {
        const code = String((e as { status?: unknown }).status ?? (e instanceof Error ? e.message.slice(0, 20) : "api"));
        throw new HttpError(502, "internal_error", `만들지 못했어요 (원인 코드 ${code})`);
      }
    }
    if ("mode" in body) {
      const prompt = finishPrompt(body.texts, body.style, body.industry || "shop", "9:16", body.person, body.personLook);
      const results = await Promise.all(
        body.models.map(async (m) => {
          try {
            return { model: m, label: FINISH_MODELS[m].label, images: await runFinish(m, prompt, body.image) };
          } catch (e) {
            const code = String((e as { status?: unknown }).status ?? "api");
            return { model: m, label: FINISH_MODELS[m].label, images: [] as string[], error: `만들지 못했어요 (원인 코드 ${code})` };
          }
        }),
      );
      return NextResponse.json({ ok: true, prompt, results });
    }
    const b = { ...body.brief, points: body.brief.points.filter(Boolean), menus: body.brief.menus.filter(Boolean), industry: body.brief.industry || "local" };
    const prompt = labPrompt(b, body.aspect);
    const results = await Promise.all(
      body.models.map(async (m) => {
        try {
          return { model: m, label: LAB_MODELS[m].label, images: await runLab(m, prompt, body.aspect, body.count) };
        } catch (e) {
          const code = String((e as { status?: unknown }).status ?? "api");
          return { model: m, label: LAB_MODELS[m].label, images: [] as string[], error: `만들지 못했어요 (원인 코드 ${code})` };
        }
      }),
    );
    return NextResponse.json({ ok: true, prompt, results });
  } catch (err) {
    return handleRouteError(err);
  }
}
