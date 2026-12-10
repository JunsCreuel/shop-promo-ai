import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/guards";
import { HttpError, handleRouteError, jsonError, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/security/rateLimit";
import { isImageConfigured } from "@/lib/auto/imageGen";
import { LAB_MODELS, labPrompt, runLab, type LabModel } from "@/lib/auto/posterLab";
import { COMPARE_MODELS, compareRender, type CompareModel } from "@/lib/auto/modelCompare";
import { ENGINE_LABEL, ENGINE_USD, FULL_ARTS, FULL_ASPECTS, FULL_MODEL, FULL_LOOKS, PHOTO_LOOKS, SCENE_ASPECTS, checkTexts, fullRender, readImageTexts, sceneRender, menuRender, MENU_ASPECTS, type FullArt } from "@/lib/auto/fullRender";
import { DRAFT_LAYOUT_IDS, type DraftLayout } from "@/components/admin/fullDraft";
import { CAFE_STYLES } from "@/lib/auto/menuBoard";
import { LAYER_COUNTS, splitLayers } from "@/lib/auto/layerSplit";
import { splitFullRes } from "@/lib/auto/fullResSplit";
import { freeMark } from "@/lib/auto/freeMark";
import { INDUSTRIES, type IndustryId } from "@/components/auto-banner/brief";
import { situationById } from "@/components/auto-banner/situations";
import { webEventHint } from "@/components/auto-banner/webEvents";
import { topColors } from "@/lib/auto/palette";

/**
 * POST /api/admin/lab — 포스터 시험 (관리자만, 크레딧 없음, 하루 300번 — LAB_DAILY)
 *   기본: 글씨까지 이미지 AI 가 통째로 그리기
 *   mode "full": 평평한 밑그림 한 장 전체를 이미지 AI 가 광고 이미지로 다시 그리고 글자를 읽어 대조 (2026-11-17 전체 렌더 시험)
 *     look = 사진 조건 (2026-11-18, now·A plain·B owner·D real · 11-19 E free·F nodraft·G studio), B·E·G 는 photo(올린 사진), G 는 bigWord(배경 큰 글자)
 *   mode "scene": 장면 사진 한 장 (글→그림, 또는 우리 홍보물을 장면 안에)
 *   mode "layers": 홍보물 그림 한 장을 투명 레이어 N장으로 나누기 (2026-11-19 레이어로 나누기 시험, lib/auto/layerSplit.ts — 결과가 약 0.4MP 로 줄어듦)
 *   mode "fullres": 원본 크기 그대로 물건·글자를 하나씩 오리고 지운 배경을 만든다 (2026-11-19 "화질이 깨지면 안 된다", lib/auto/fullResSplit.ts)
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

const fullSchema = z.object({
  mode: z.literal("full"),
  /** 평평한 밑그림 (브라우저가 그린 것, 글자 내용·자리만 잡음) */
  image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/),
  /** 밑그림에 들어 있는 글 전부 (그림 속 글자와 대조한다) */
  texts: z.array(z.string().trim().min(1).max(60)).min(1).max(18),
  /** 메뉴 이름 · 가격 줄 (가격 줄을 짝으로 받는 디자인, 손님 화면과 같게) */
  items: z.array(z.object({ name: z.string().trim().min(1).max(24), price: z.string().trim().min(1).max(14) })).max(6).default([]),
  art: z.enum(Object.keys(FULL_ARTS) as [FullArt, ...FullArt[]]),
  aspect: z.enum(FULL_ASPECTS),
  /** 밑그림 배치 (주인공 자리를 지시문에 알려 준다) */
  layout: z.enum(DRAFT_LAYOUT_IDS as [DraftLayout, ...DraftLayout[]]).default("left"),
  /** 주인공으로 그릴 것 (설명) · 업종 */
  subject: s(200),
  focus: s(200),
  industry: s(60),
  /** 판매가 · 정가 (가격 줄 지시와 검사용, texts 안에도 들어 있음) */
  price: s(14),
  was: s(14),
  /** 사진 조건 (2026-11-18) */
  look: z.enum(FULL_LOOKS).default("now"),
  /** B: 주인공으로 쓸 진짜 사진 (브라우저가 줄여 보냄) */
  photo: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).optional(),
  /** G: 배경 큰 글자 (영어 한 단어, 2026-11-19) */
  bigWord: z.string().trim().max(14).regex(/^[A-Za-z]*$/).default(""),
  /** 업종 규칙 (손님 화면처럼 industryDesign 규칙을 붙인다) · 한 번만 그리기 (떨어져도 다시 그리지 않음) — 2026-11-28 P-017 시험 그림 3장 */
  industryId: z.enum(INDUSTRIES.map((i) => i.id) as [IndustryId, ...IndustryId[]]).optional(),
  oneTry: z.boolean().default(false),
  /** 몇 번째 칸 (업종 색을 돌림, 손님 화면과 같게) */
  variant: z.number().int().min(0).max(19).default(0),
  /** 상황 (손님 화면과 같은 상황 줄 · 크기 순서, 2026-11-28 P-018 가격 두 번 시험) */
  situation: z.string().trim().max(40).default(""),
  /** 두 시안 합치기 시험 (P-024): 바탕 시안 · 글자 짜임 시안 그림 (손님 쪽은 서버가 디자인 칸에서 읽음, 시험 화면은 관리자가 직접 넘김) */
  merge: z.object({ bg: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/), text: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/) }).optional(),
  /** 따라 그리기 시험 (P-024): 고른 시안 그림 + 배경 · 색 */
  prefer: z.object({ image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/), aspects: z.array(z.enum(["bg", "color"])).min(1).max(2) }).optional(),
  /** 카드배너 묶음 표지 (P-031 ① 시험): 관리자 시험은 그림을 바로 받음 — 손님 경로는 디자인 칸에서 서버가 읽음 */
  series: z.object({ image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/) }).optional(),
  /** 고쳐 그리기 (2026-11-28 P-018 C13): 예전 결과 그림 + 그때 글·비율 */
  revise: z
    .object({
      image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
      texts: z.array(z.string().trim().min(1).max(40)).min(1).max(10),
      aspect: z.enum(FULL_ASPECTS).optional(),
    })
    .optional(),
  /** 그림 모델 비교 (modelCompare.ts): 같은 지시문 · 밑그림을 다른 모델에 한 번만. "now" = 지금 모델(한 번만) */
  compare: z.enum(["now", ...(Object.keys(COMPARE_MODELS) as CompareModel[])]).optional(),
});

/** mode "menu": 메뉴판 한 장 (2026-11-20 메뉴판 시험, lib/auto/menuBoard.ts) */
const menuSchema = z.object({
  mode: z.literal("menu"),
  kind: z.enum(["food", "cafe"]),
  shop: z.string().trim().min(1).max(30),
  title: s(20),
  signature: s(30),
  aspect: z.enum(MENU_ASPECTS).default("2:3"),
  items: z.array(z.object({ cat: s(24), name: z.string().trim().min(1).max(24), desc: s(30), price: z.string().trim().min(1).max(14) })).min(1).max(20),
  /** 카페 짜임 (2026-11-20 레퍼런스: grid = 대표 메뉴 사진 줄 + 두 단 + 아래 안내 줄) */
  style: z.enum(CAFE_STYLES).default("list"),
  signatures: z.array(z.string().trim().max(24)).max(4).default([]),
  footer: z.array(z.object({ label: s(12), value: s(40) })).max(3).default([]),
});

/** mode "scene": 장면 사진 한 장 (2026-11-19 로그인 화면 왼쪽 판용, 지시문은 관리자가 적음, 글자 검사 없음) */
const sceneSchema = z.object({
  mode: z.literal("scene"),
  prompt: z.string().trim().min(10).max(1500),
  /** 장면 안에 넣을 우리 홍보물 그림 (선택) */
  image: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).optional(),
  aspect: z.enum(SCENE_ASPECTS),
  /** 글자 없는 사진 (카드뉴스 AI 분위기 사진, 2026-12-01 대표 "닭강정 간판 글자가 포개착닭맛처럼 이상하게 되는 게 거슬려"): 만든 뒤 글자를 읽어 보이면 한 번 다시 그림 */
  noText: z.boolean().default(false),
});

const layersSchema = z.object({
  mode: z.literal("layers"),
  image: z.string().max(9_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
  layers: z.number().int().refine((n) => (LAYER_COUNTS as readonly number[]).includes(n)),
  /** 그림 설명 (선택, 영어) */
  caption: z.string().trim().max(300).optional(),
});

/** mode "mark": 이미 있는 그림에 무료 체험 표시만 박아 보기 (2026-11-25, 그림 AI 를 부르지 않음 — 비용 없음) */
const markSchema = z.object({
  mode: z.literal("mark"),
  image: z.string().max(9_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
});

/**
 * mode "check": 그림 없이 읽은 글만으로 글자 검사를 다시 돌려 보기 (2026-11-25 글자 검사 보강, 그림 AI 를 부르지 않음 — 글 AI 한 번).
 * image 를 주면 그 그림의 글을 먼저 읽는다 (P-031 ② 예전 통과 그림으로 거짓 양성 확인 — 그림 읽기 약 10원, 그림 AI 는 안 부름).
 * 실패 기록의 읽은 글(seen)을 넣어 검사가 무엇을 잡고 놓치는지 본다.
 */
const checkSchema = z.object({
  mode: z.literal("check"),
  texts: z.array(z.string().trim().min(1).max(60)).min(1).max(18),
  seen: z.array(z.string().max(80)).max(60).default([]),
  image: z.string().max(9_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).optional(),
  once: z.array(z.string().trim().max(40)).max(10).default([]),
  price: s(14),
  was: s(14),
});

const fullResSchema = z.object({
  mode: z.literal("fullres"),
  image: z.string().max(9_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
  /** 특히 옮기고 싶은 것 (선택) */
  hint: z.string().trim().max(200).optional(),
  /** 배경 만들기: 지우개 모델 · AI 다시 그리기 · 둘 다 (A 비교 시험, 2026-11-19) */
  plate: z.enum(["eraser", "ai", "both"]).optional(),
});

export const maxDuration = 240;

/** 관리자 시험 하루 횟수 (2026-11-20 사용자 "관리자 시험 기능 횟수를 늘려": 30 → 300, 업종 × 디자인 레퍼런스 그림을 시험 화면에서 만들기 때문. 관리자만, 한 번 약 220원) */
const LAB_DAILY = 300;

export async function POST(request: Request) {
  try {
    const user = await requireApiUser("manager");
    const body = await readJson(request, z.union([markSchema, checkSchema, fullSchema, menuSchema, sceneSchema, layersSchema, fullResSchema, bodySchema]));
    if ("mode" in body && body.mode === "mark") {
      return NextResponse.json({ ok: true, image: await freeMark(body.image) });
    }
    if ("mode" in body && body.mode === "check") {
      const read = body.image ? await readImageTexts(body.image) : null;
      if (read && !read.texts) return NextResponse.json({ ok: false, readError: read.error ?? "읽지 못함" }, { status: 502 });
      const seen = read?.texts ?? body.seen;
      const c = await checkTexts(body, seen);
      return NextResponse.json({ ok: true, textOk: c.ok, missing: c.missing, extraNumbers: c.extraNumbers, issues: c.issues, seen });
    }
    if (!isImageConfigured()) return jsonError(503, "not_implemented", "사진 기능이 아직 연결되지 않았어요.");
    // 나누기 시험은 포스터 그리기 시험과 따로 센다 (2026-11-19: 그리기 시험으로 30번을 다 써 나누기 비교를 못 하던 것)
    const splitTest = "mode" in body && (body.mode === "fullres" || body.mode === "layers");
    const limit = await rateLimit(splitTest ? `adminlab-split:${user.uid}` : `adminlab:${user.uid}`, LAB_DAILY, 24 * 60 * 60);
    if (!limit.ok) throw new HttpError(429, "quota_exceeded", "오늘 시험 횟수를 다 썼어요.");
    // mode 가 있는 요청은 전체 렌더뿐 (3D 마무리 시험은 2026-11-18 지움)
    if ("mode" in body && body.mode === "fullres") {
      try {
        return NextResponse.json({ ok: true, ...(await splitFullRes({ image: body.image, hint: body.hint, plate: body.plate })) });
      } catch (e) {
        const code = String((e as { status?: unknown }).status ?? (e instanceof Error ? e.message.slice(0, 20) : "api"));
        throw new HttpError(502, "internal_error", `나누지 못했어요 (원인 코드 ${code})`);
      }
    }
    if ("mode" in body && body.mode === "layers") {
      try {
        return NextResponse.json({ ok: true, ...(await splitLayers({ image: body.image, layers: body.layers, caption: body.caption })) });
      } catch (e) {
        const code = String((e as { status?: unknown }).status ?? (e instanceof Error ? e.message.slice(0, 20) : "api"));
        throw new HttpError(502, "internal_error", `나누지 못했어요 (원인 코드 ${code})`);
      }
    }
    if ("mode" in body && body.mode === "menu") {
      try {
        return NextResponse.json({ ok: true, ...(await menuRender(body)) });
      } catch (e) {
        const code = String((e as { status?: unknown }).status ?? (e instanceof Error ? e.message.slice(0, 20) : "api"));
        throw new HttpError(502, "internal_error", `만들지 못했어요 (원인 코드 ${code})`);
      }
    }
    if ("mode" in body && body.mode === "scene") {
      try {
        let image = await sceneRender({ prompt: body.prompt, image: body.image, aspect: body.aspect });
        if (!body.noText) return NextResponse.json({ ok: true, image });
        const hasText = async (img: string) => ((await readImageTexts(img)).texts ?? []).some((t) => /[가-힣A-Za-z]{2,}/.test(t));
        let retried = false;
        if (await hasText(image)) {
          retried = true;
          image = await sceneRender({ prompt: `${body.prompt} Absolutely no signboards, menus, labels or any readable letters anywhere in the frame; frame it close so no signs are visible.`, image: body.image, aspect: body.aspect });
        }
        return NextResponse.json({ ok: true, image, retried });
      } catch (e) {
        const code = String((e as { status?: unknown }).status ?? (e instanceof Error ? e.message.slice(0, 20) : "api"));
        throw new HttpError(502, "internal_error", `만들지 못했어요 (원인 코드 ${code})`);
      }
    }
    if ("mode" in body) {
      // 진짜 사진 (B 올린 사진). 없으면 그 조건은 쓸 수 없다
      // B 는 사진이 꼭 있어야 하고, E·G 는 사진이 있으면 그 상품을 그대로 다시 그린다 (선택)
      if (body.look === "owner" && !body.photo) throw new HttpError(400, "invalid_request", "주인공으로 쓸 사진을 먼저 올려 주세요.");
      const photo = PHOTO_LOOKS.includes(body.look) ? body.photo : undefined;
      try {
        const sit = situationById(body.situation);
        const liked = body.prefer;
        const colors = liked?.aspects.includes("color") ? await topColors(Buffer.from(liked.image.split(",")[1] ?? "", "base64")).catch(() => []) : [];
        const prefer = liked ? { ...(liked.aspects.includes("bg") ? { image: liked.image } : {}), ...(colors.length ? { colors } : {}) } : undefined;
        const series = body.series ? { image: body.series.image, colors: await topColors(Buffer.from(body.series.image.split(",")[1] ?? "", "base64")).catch(() => []) } : undefined;
        if (body.compare && body.compare !== "now") {
          const sitC = sit ? { id: sit.id, label: sit.label, hero: sit.hero } : webEventHint(body.situation);
          return NextResponse.json({ ok: true, ...(await compareRender(body.compare, { image: body.image, texts: body.texts, art: body.art, subject: body.subject, focus: body.focus, industry: body.industry, aspect: body.aspect, layout: body.layout, price: body.price, was: body.was, look: body.look, items: body.items, bigWord: body.bigWord, industryId: body.industryId, variant: body.variant, situation: sitC })) });
        }
        const t0 = Date.now();
        const out = await fullRender({ image: body.image, texts: body.texts, art: body.art, subject: body.subject, focus: body.focus, industry: body.industry, aspect: body.aspect, layout: body.layout, price: body.price, was: body.was, look: body.look, items: body.items, photo, bigWord: body.bigWord, industryId: body.industryId, variant: body.variant, situation: sit ? { id: sit.id, label: sit.label, hero: sit.hero } : webEventHint(body.situation), oneTry: body.compare === "now" ? true : body.oneTry, revise: body.revise, merge: body.merge, prefer, series });
        return NextResponse.json({ ok: true, ...out, ...(body.compare === "now" ? { label: `${ENGINE_LABEL} (지금)`, model: FULL_MODEL, ms: Date.now() - t0, usd: ENGINE_USD } : {}) });
      } catch (e) {
        const code = String((e as { status?: unknown }).status ?? (e instanceof Error ? e.message.slice(0, 20) : "api"));
        throw new HttpError(502, "internal_error", `만들지 못했어요 (원인 코드 ${code})`);
      }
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
