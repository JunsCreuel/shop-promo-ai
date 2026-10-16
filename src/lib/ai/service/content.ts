import "server-only";
import type { z } from "zod";
import { assertCanAccessShop } from "@/lib/auth";
import { makeCheckContext } from "@/lib/checks/copy";
import { scrubReviewText } from "@/lib/checks/tasks/review";
import { P4_LIMITS } from "@/lib/checks/tasks/instagram";
import { graphemeLength } from "@/lib/checks/text";
import { listPosts } from "@/lib/db";
import type { NoticeInput, SessionUser, Shop } from "@/lib/types";
import type { EventIdeasData, InstagramData, PlaceData, ReviewReplyData } from "@/lib/types/api";
import { addDays, kstDate, kstYearMonth, nextYearMonth } from "@/lib/utils/time";
import { calendarFor, seasonOf, seasonOfDate } from "../calendar";
import { runEventIdeas, runInstagram, runPlaceIntro, runPlaceNews, runReviewReply } from "../pipeline/content";
import type { eventIdeasRequestStrict, instagramRequestStrict, placeRequestStrict, reviewReplyRequestStrict } from "../requests";
import { sourceHashOf, toShopData } from "../shopData";
import type { P10Params, P4Params, P5IntroParams, P5NewsOutput, P5NewsParams, P6Params } from "../types";
import { assembleInstagramCaption, assemblePlaceNewsBody } from "./blocks";
import { invalid, missingFor, notFound, runFeature, type EngineOptions } from "./engine";

/**
 * POST /api/ai/instagram (P4), /api/ai/place (P5), /api/ai/events (P6), /api/ai/review-reply (P10).
 * 초안(posts) 저장은 SNS 글 모듈(E)이 generationId 로 한다 (여기서는 postId: null).
 */

/** 플레이스 소개란 글자 수 — ⚠️ 시작값. 실제 스마트플레이스 소개란 한도를 확인해 바꾸세요 */
export const PLACE_INTRO_MAX_CHARS = 600;
/** 플레이스 대표 키워드 칸 수 (최대 5) */
export const PLACE_KEYWORD_COUNT = 5;
/** 플레이스 소식 글자 수 — 문서의 확인 전 시작값 (30, 400) */
export const PLACE_NEWS_LIMITS = { titleMaxChars: 30, bodyMaxChars: 400 } as const;
/** 리뷰 답글 후보 수·글자 수 (문서 params 예시) */
export const REVIEW_REPLY_PARAMS: P10Params = { count: 2, maxChars: 150 };

const warningLines = (warnings: Array<{ path: string; reason: string }>, notes: string[]) => [
  ...notes,
  ...warnings.map((w) => `${w.path}: ${w.reason}`),
];

/** 이벤트로 글을 만들 수 있는지 (P6: 혜택 크기가 채워지기 전에는 그 이벤트로 배너·게시물을 만들 수 없다) */
function findUsableEvent(shop: Shop, eventId: string | undefined) {
  if (!eventId) return { error: invalid("이벤트를 골라 주세요.") };
  const event = shop.events.find((e) => e.id === eventId);
  if (!event) return { error: notFound("이벤트를 찾을 수 없어요.") };
  if (!event.benefitText.trim()) return { error: missingFor("이벤트 혜택을 먼저 입력해 주세요.", ["이벤트 혜택 내용을 입력해 주세요."]) };
  return { event };
}

// ── P4 인스타그램 ──

export async function generateInstagram(user: SessionUser, body: z.infer<typeof instagramRequestStrict>, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  const shopData = toShopData(shop);
  const checkCtx = makeCheckContext(shopData);
  return runFeature({
    user,
    shop,
    feature: "P4",
    options,
    countedPromptIds: ["P4"],
    prepare: async () => {
      let topicDetail: unknown = null;
      let event = null;
      const notice = body.notice ?? null;
      // 주제의 근거 데이터가 하나도 없으면 부르지 않는다
      if (body.topic === "spaceIntro" && !shopData.intro && shopData.strengths.length === 0 && !shopData.photos.some((p) => p.note)) {
        return missingFor("이 주제를 쓰려면 가게 소개나 장점, 사진 설명을 입력해 주세요.", ["가게 소개, 장점, 사진 설명 중 하나를 입력해 주세요."]);
      }
      if (body.topic === "menuSpotlight") {
        const menu = shopData.menus.find((m) => m.id === body.menuId);
        if (!body.menuId) return invalid("소개할 메뉴를 골라 주세요.");
        if (!menu) return notFound("메뉴를 찾을 수 없어요.");
        if (!menu.description) return missingFor("이 주제를 쓰려면 메뉴 설명을 입력해 주세요.", [`${menu.name} 메뉴 설명을 입력해 주세요.`]);
        topicDetail = menu;
      }
      if (body.topic === "eventPromo") {
        const found = findUsableEvent(shop, body.eventId);
        if (found.error) return found.error;
        event = found.event;
        topicDetail = shopData.events.find((e) => e.id === event!.id) ?? null;
      }
      if (body.topic === "notice") {
        if (!notice) return missingFor("공지 내용을 먼저 확정해 주세요.", ["공지 종류와 내용을 입력해 주세요."]);
        topicDetail = { kind: notice.kind, text: notice.text };
      }
      let recentHooks: string[] = [];
      try {
        recentHooks = (await listPosts(shop.id, { kind: "instagram", limit: 5 }))
          .map((p) => (p.kind === "instagram" ? p.content.hook : ""))
          .filter(Boolean);
      } catch (err) {
        console.warn("[ai] 최근 게시물 첫 줄을 읽지 못했어요", (err as Error).message);
      }
      const today = kstDate();
      const params: P4Params = {
        topic: body.topic,
        today,
        season: seasonOfDate(today),
        hashtagCount: body.hashtagCount,
        emojiPolicy: body.emojiPolicy,
      };
      return { ok: true, value: { params, topicDetail, recentHooks, event, notice } };
    },
    execute: (run, p) =>
      runInstagram(run, { shopData, checkCtx, params: p.params, topicDetail: p.topicDetail, recentHooks: p.recentHooks, ownerRequest: body.ownerRequest ?? "" }),
    generations: (result) => [
      { promptId: "P4", params: result.params, output: result.data, sourceHash: sourceHashOf(shopData), warnings: warningLines(result.warnings, result.notes) },
    ],
    respond: (result, p): InstagramData => {
      const caption = assembleInstagramCaption(shop, result.data, p.params.topic, { event: p.event, notice: p.notice });
      if (graphemeLength(caption) > P4_LIMITS.caption) result.notes.push(`조립한 캡션이 인스타그램 한도(${P4_LIMITS.caption}자)를 넘어요. 본문을 줄여 주세요.`);
      return { draft: result.data, caption, postId: null };
    },
  });
}

// ── P5 플레이스 ──

export async function generatePlace(user: SessionUser, body: z.infer<typeof placeRequestStrict>, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  const shopData = toShopData(shop);
  const checkCtx = makeCheckContext(shopData);
  if (body.mode === "intro") {
    const params: P5IntroParams = { mode: "intro", maxChars: PLACE_INTRO_MAX_CHARS, keywordCount: PLACE_KEYWORD_COUNT };
    return runFeature({
      user,
      shop,
      feature: "P5",
      options,
      countedPromptIds: ["P5.intro"],
      prepare: async () => ({ ok: true, value: null }),
      execute: (run) => runPlaceIntro(run, { shopData, checkCtx, params, topicDetail: null, ownerRequest: body.ownerRequest ?? "" }),
      generations: (result) => [
        { promptId: "P5.intro", params: result.params, output: result.data, sourceHash: sourceHashOf(shopData), warnings: warningLines(result.warnings, result.notes) },
      ],
      respond: (result): PlaceData => ({ mode: "intro", draft: result.data, postId: null }),
    });
  }
  type NewsPrepared = { params: P5NewsParams; event: Shop["events"][number] | null; notice: NoticeInput | null; topicDetail: unknown };
  return runFeature<NewsPrepared, P5NewsOutput>({
    user,
    shop,
    feature: "P5",
    options,
    countedPromptIds: ["P5.news"],
    prepare: async () => {
      if (!body.newsTopic) return invalid("소식 주제(이벤트 또는 공지)를 골라 주세요.");
      const params: P5NewsParams = { mode: "news", newsTopic: body.newsTopic, ...PLACE_NEWS_LIMITS };
      if (body.newsTopic === "event") {
        const found = findUsableEvent(shop, body.eventId);
        if (found.error) return found.error;
        return { ok: true, value: { params, event: found.event, notice: null, topicDetail: shopData.events.find((e) => e.id === found.event.id) ?? null } };
      }
      if (!body.notice) return missingFor("공지 내용을 먼저 확정해 주세요.", ["공지 종류와 내용을 입력해 주세요."]);
      return { ok: true, value: { params, event: null, notice: body.notice, topicDetail: { kind: body.notice.kind, text: body.notice.text } } };
    },
    execute: (run, p) => runPlaceNews(run, { shopData, checkCtx, params: p.params, topicDetail: p.topicDetail, ownerRequest: body.ownerRequest ?? "" }),
    generations: (result) => [
      { promptId: "P5.news", params: result.params, output: result.data, sourceHash: sourceHashOf(shopData), warnings: warningLines(result.warnings, result.notes) },
    ],
    respond: (result, p): PlaceData => ({
      mode: "news",
      draft: result.data,
      fullBody: assemblePlaceNewsBody(result.data.body, { event: p.event, notice: p.notice }),
      postId: null,
    }),
  });
}

// ── P6 이벤트 제안 ──

export async function generateEventIdeas(user: SessionUser, body: z.infer<typeof eventIdeasRequestStrict>, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  const shopData = toShopData(shop);
  return runFeature({
    user,
    shop,
    feature: "P6",
    options,
    countedPromptIds: ["P6"],
    prepare: async () => {
      const today = kstDate();
      const thisMonth = kstYearMonth();
      // 기본은 다음 달 (이벤트는 미리 알려야 손님이 예약할 수 있다)
      const yearMonth = body.yearMonth ?? nextYearMonth(thisMonth);
      if (yearMonth < thisMonth) return invalid("지난 달의 이벤트는 제안할 수 없어요.");
      const calendar = calendarFor(today, yearMonth);
      const params: P6Params = { today, yearMonth, season: seasonOf(Number(yearMonth.slice(5, 7))), calendar };
      // 최근 6개월 이벤트
      const since = addDays(today, -183);
      const pastEvents = shop.events
        .filter((e) => (e.startDate ?? e.endDate ?? "") >= since)
        .map((e) => ({ title: e.title, benefitType: e.benefitType, month: (e.startDate ?? e.endDate ?? "").slice(0, 7) }));
      const checkCtx = makeCheckContext(shopData, { extraAllowedNumberTerms: calendar.map((c) => c.name) });
      return { ok: true, value: { params, pastEvents, checkCtx } };
    },
    execute: (run, p) => runEventIdeas(run, { shopData, checkCtx: p.checkCtx, params: p.params, pastEvents: p.pastEvents, ownerRequest: body.ownerRequest ?? "" }),
    generations: (result) => [
      { promptId: "P6", params: result.params, output: result.data, sourceHash: sourceHashOf(shopData), warnings: warningLines(result.warnings, result.notes) },
    ],
    respond: (result): EventIdeasData => ({ ideas: result.data, postId: null }),
  });
}

// ── P10 리뷰 답글 ──

export async function generateReviewReply(user: SessionUser, body: z.infer<typeof reviewReplyRequestStrict>, options: EngineOptions) {
  const shop = await assertCanAccessShop(user, body.shopId);
  const shopData = toShopData(shop);
  const checkCtx = makeCheckContext(shopData);
  return runFeature({
    user,
    shop,
    feature: "P10",
    options,
    countedPromptIds: ["P10"],
    prepare: async () => {
      // 닉네임·이름·전화번호 모양을 지우고 1,000자로 자른다
      const reviewText = scrubReviewText(body.reviewText);
      if (!reviewText) return invalid("리뷰 원문을 붙여 넣어 주세요.");
      return { ok: true, value: { reviewText } };
    },
    execute: (run, p) => runReviewReply(run, { shopData, checkCtx, params: REVIEW_REPLY_PARAMS, reviewText: p.reviewText, ownerRequest: body.ownerRequest ?? "" }),
    // 리뷰 원문(손님 글)은 생성 기록에 남기지 않는다 (params 는 count·maxChars 만)
    generations: (result) => [
      { promptId: "P10", params: result.params, output: result.data, sourceHash: sourceHashOf(shopData), warnings: warningLines(result.warnings, result.notes) },
    ],
    respond: (result): ReviewReplyData => ({ draft: result.data, postId: null }),
  });
}
