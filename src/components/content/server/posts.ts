import "server-only";
import type { z } from "zod";
import { canUseFeature } from "@/config/plans";
import { scrubReviewText } from "@/lib/checks/tasks/review";
import { getGeneration, getSubscription } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { isSubscriptionUsable, type FeatureId, type Post, type PostKind, type PromptId, type SessionUser, type Shop } from "@/lib/types";
import { buildInstagramCaption, buildPlaceNewsBody, oneLine } from "../lib/captions";
import { toContentShop } from "../lib/contentShop";
import { CONTENT_SCHEMAS, type ContentOf } from "../lib/postSchemas";
import type { ClientPost, ContentShop } from "../lib/types";

/**
 * 글 초안 API(/api/posts) 의 서버 쪽 규칙 (서버 전용).
 *
 * - 요금제 확인: 글 종류마다 그 AI 기능을 이 요금제·이 사람이 쓸 수 있어야 저장할 수 있다.
 *   (화면에서 숨기는 것만으로는 부족 — mvp-spec "권한은 서버에서 한 번 더")
 * - 화면이 보낸 이벤트·메뉴·사진 id 는 이 가게에 실제로 있는 것만 받는다.
 * - 캡션·소식 본문의 혜택·기간 블록은 서버가 가게 데이터로 조립한다.
 */

/** 글 종류 → 요금제 표의 기능 번호 */
export const KIND_FEATURE: Record<PostKind, FeatureId> = {
  instagram: "P4",
  placeIntro: "P5",
  placeNews: "P5",
  reviewReply: "P10",
  eventIdeas: "P6",
};

/** 글 종류 → 그 글을 만드는 AI 작업 (생성 기록 확인용) */
export const KIND_PROMPT: Record<PostKind, PromptId> = {
  instagram: "P4",
  placeIntro: "P5.intro",
  placeNews: "P5.news",
  reviewReply: "P10",
  eventIdeas: "P6",
};

/** 이 사람이 이 가게에서 이 종류의 글을 새로 저장·수정할 수 있는지. 아니면 403. */
export async function assertCanWriteKind(user: SessionUser, shop: Shop, kind: PostKind): Promise<void> {
  if (!canUseFeature(shop.plan, KIND_FEATURE[kind], user.role)) {
    throw new HttpError(403, "plan_not_allowed", "지금 요금제에서는 이 글을 저장할 수 없어요.");
  }
  // 원장님은 구독이 살아 있어야 한다 (매니저는 관리 목적으로 허용 — 대시보드 다른 화면과 같은 규칙)
  if (user.role === "owner") {
    const subscription = await getSubscription(shop.id);
    if (!isSubscriptionUsable(subscription)) {
      throw new HttpError(403, "plan_not_allowed", "요금제 결제 후 글을 저장할 수 있어요.");
    }
  }
}

/** zod 오류 → 원장님께 보여 줄 한 문장 (우리가 쓴 한국어 문장이 있으면 그것, 아니면 일반 안내) */
export function firstIssueMessage(error: z.ZodError): string {
  const message = error.issues.find((i) => /[가-힣]/.test(i.message))?.message;
  return message ?? "입력값을 다시 확인해 주세요.";
}

/** 생성 기록이 이 가게의 같은 종류 작업인지 확인하고 돌려준다 */
export async function verifyGeneration(shopId: string, generationId: string | null, kind: PostKind) {
  if (!generationId) return null;
  const generation = await getGeneration(shopId, generationId);
  if (!generation || generation.promptId !== KIND_PROMPT[kind]) {
    throw new HttpError(400, "invalid_request", "AI 생성 기록을 찾을 수 없어요. 다시 만들어 주세요.");
  }
  return generation;
}

function hasEvent(shop: Shop, id: string) {
  return shop.events.some((e) => e.id === id);
}

function notFound(message: string): never {
  throw new HttpError(400, "invalid_request", message);
}

/**
 * 화면이 보낸 content 를 검사·정리하고, 서버가 붙일 값(캡션 등)을 채운다.
 * 결과는 posts 저장소에 그대로 넣을 수 있는 모양이다.
 */
export function buildPostContent(kind: PostKind, raw: unknown, shop: Shop): Post["content"] {
  const parsed = CONTENT_SCHEMAS[kind].safeParse(raw);
  if (!parsed.success) throw new HttpError(400, "invalid_request", firstIssueMessage(parsed.error));
  const contentShop = toContentShop(shop);

  switch (kind) {
    case "instagram":
      return instagramContent(parsed.data as ContentOf<"instagram">, shop, contentShop);
    case "placeNews":
      return placeNewsContent(parsed.data as ContentOf<"placeNews">, shop, contentShop);
    case "reviewReply": {
      const c = parsed.data as ContentOf<"reviewReply">;
      // 손님 리뷰 원문에서 전화번호·이메일·이름 모양을 지운다 (engine-prompts.md P10 review_text)
      return { ...c, reviewText: scrubReviewText(c.reviewText) };
    }
    case "eventIdeas": {
      const c = parsed.data as ContentOf<"eventIdeas">;
      const menuIds = new Set(shop.menus.map((m) => m.id));
      return { ...c, ideas: c.ideas.map((idea) => ({ ...idea, linkedMenuIds: idea.linkedMenuIds.filter((id) => menuIds.has(id)) })), createdEventId: null };
    }
    case "placeIntro":
      return parsed.data as ContentOf<"placeIntro">;
  }
}

function instagramContent(c: ContentOf<"instagram">, shop: Shop, contentShop: ContentShop) {
  const eventId = c.topic === "eventPromo" ? c.eventId : "";
  const menuId = c.topic === "menuSpotlight" ? c.menuId : "";
  const notice = c.topic === "notice" ? c.notice : null;
  if (c.topic === "eventPromo" && !hasEvent(shop, eventId)) notFound("이벤트를 찾을 수 없어요. 이벤트를 다시 골라 주세요.");
  if (menuId && !shop.menus.some((m) => m.id === menuId)) notFound("메뉴를 찾을 수 없어요. 메뉴를 다시 골라 주세요.");
  if (c.topic === "notice" && !notice) notFound("공지 내용을 먼저 입력해 주세요.");

  const photoIds = new Set(shop.photos.map((p) => p.id));
  const photoSuggestions = c.photoSuggestions.map((p) => ({ ...p, photoId: photoIds.has(p.photoId) ? p.photoId : "" }));
  const draft = { ...c, eventId, menuId, notice, photoSuggestions };
  return { ...draft, caption: buildInstagramCaption(contentShop, draft) };
}

function placeNewsContent(c: ContentOf<"placeNews">, shop: Shop, contentShop: ContentShop) {
  const eventId = c.newsTopic === "event" ? c.eventId : "";
  const notice = c.newsTopic === "notice" ? c.notice : null;
  if (c.newsTopic === "event" && !hasEvent(shop, eventId)) notFound("이벤트를 찾을 수 없어요. 이벤트를 다시 골라 주세요.");
  if (c.newsTopic === "notice" && !notice) notFound("공지 내용을 먼저 입력해 주세요.");
  const draft = { ...c, eventId, notice };
  return { ...draft, fullBody: buildPlaceNewsBody(contentShop, draft) };
}

/** 목록에 보일 제목 (원장님이 정하지 않았으면 내용으로) */
export function defaultTitle(kind: PostKind, content: Post["content"]): string {
  const short = (text: string, max = 30) => {
    const t = oneLine(text);
    return t.length > max ? `${t.slice(0, max)}…` : t;
  };
  switch (kind) {
    case "instagram": {
      const c = content as ContentOf<"instagram">;
      return short(c.hook || c.body) || "인스타그램 게시물";
    }
    case "placeIntro":
      return "플레이스 소개글";
    case "placeNews":
      return short((content as ContentOf<"placeNews">).title) || "플레이스 소식";
    case "reviewReply":
      return `리뷰 답글 · ${short((content as ContentOf<"reviewReply">).reviewText, 20)}`;
    case "eventIdeas": {
      const month = Number((content as ContentOf<"eventIdeas">).yearMonth.slice(5, 7));
      return `${month}월 이벤트 제안`;
    }
  }
}

/**
 * 저장된 글 → 화면에 보낼 모양.
 * 만든 사람 uid 는 빼고, 캡션·소식 본문은 지금 가게 데이터로 다시 조립한다
 * (engine-prompts.md: "게시 시점의 데이터로 다시 조립하므로 … 게시되는 글은 최신 값").
 */
export function toClientPost(post: Post, contentShop: ContentShop): ClientPost {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { createdByUid, ...rest } = post;
  if (rest.kind === "instagram") {
    return { ...rest, content: { ...rest.content, caption: buildInstagramCaption(contentShop, rest.content) } };
  }
  if (rest.kind === "placeNews") {
    return { ...rest, content: { ...rest.content, fullBody: buildPlaceNewsBody(contentShop, rest.content) } };
  }
  return rest;
}
