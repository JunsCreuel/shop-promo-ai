import { describe, expect, it } from "vitest";
import { toShopData } from "@/lib/ai/shopData";
import { exampleShop } from "@/lib/ai/testing/fixtures";
import type { P4Output, P4Params, P6Idea } from "@/lib/ai/types";
import { makeCheckContext } from "../copy";
import { evaluateEventIdeas } from "./events";
import { cleanHashtag, evaluateInstagram, offerAllowedForP4 } from "./instagram";
import { evaluatePlaceIntro, evaluatePlaceNews } from "./place";
import { evaluateReviewReply, scrubReviewText } from "./review";

const data = toShopData(exampleShop());
const ctx = makeCheckContext(data);

const body =
  "성수동 골목 안 조용한 관리실이에요. 창가 쪽 자리에서 편안하게 쉬어 가실 수 있어요.\n관리받는 동안 차분하게 머무르실 수 있도록 공간을 정돈해 두었어요. 처음 오셔도 편하게 쉬어 가실 수 있어요.\n바쁜 하루 끝에 잠시 들러 주세요. 궁금한 점은 편하게 물어봐 주세요.\n조용한 음악과 함께 천천히 쉬어 가시면 좋겠어요. 편한 시간에 예약해 주세요.";
const p4: P4Output = {
  hook: "조용히 쉬어 가는 자리",
  body,
  bookingGuide: "예약은 프로필 링크의 네이버 예약에서 하실 수 있어요.",
  hashtags: ["예시피부관리실", "성수동피부관리실", "성수역피부관리", "수분관리", "가을피부관리"],
  imageText: ["쉬어 가는 공간", "조용한 관리실"],
  photoSuggestions: [
    { photoId: "p1", description: "창가 자리" },
    { photoId: "x9", description: "없는 사진" },
  ],
  missingInfo: [],
  notApplied: "",
};
const params: P4Params = { topic: "spaceIntro", today: "2026-10-16", season: "가을", hashtagCount: 5, emojiPolicy: "none" };

describe("P4 인스타그램 검사", () => {
  it("통과하는 글은 그대로, 없는 사진 id 는 비운다", () => {
    const e = evaluateInstagram(p4, params, ctx);
    expect(e.repairs).toEqual([]);
    expect(e.fatal).toBe(false);
    expect(e.draft.photoSuggestions[1].photoId).toBe("");
  });

  it("offerAllowed 는 topic 으로: eventPromo 만 hook·body·imageText 에 혜택 단어 허용, bookingGuide·hashtags 는 언제나 false", () => {
    expect(offerAllowedForP4("eventPromo", "hook")).toBe(true);
    expect(offerAllowedForP4("eventPromo", "bookingGuide")).toBe(false);
    expect(offerAllowedForP4("spaceIntro", "body")).toBe(false);
    const withOffer = { ...p4, hook: "이벤트 소식 알려 드려요" };
    expect(evaluateInstagram(withOffer, params, ctx).fatal).toBe(true);
    expect(evaluateInstagram(withOffer, { ...params, topic: "eventPromo" }, ctx).fatal).toBe(false);
  });

  it("해시태그: '#'은 떼고, 띄어쓰기·특수문자·중복은 빼고, 개수가 모자라면 다시", () => {
    expect(cleanHashtag("#성수피부관리")).toEqual({ tag: "성수피부관리", problem: null });
    expect(cleanHashtag("성수 피부").problem).toContain("띄어쓰기");
    const e = evaluateInstagram({ ...p4, hashtags: ["#예시피부관리실", "성수동피부관리실", "성수동피부관리실", "피부!관리", "수분관리"] }, params, ctx);
    expect(e.draft.hashtags).toEqual(["예시피부관리실", "성수동피부관리실", "수분관리"]);
    expect(e.repairs.some((r) => r.path === "hashtags")).toBe(true);
  });

  it("이모지 정책: none 이면 하나도, light 면 hook+body 합쳐 3개까지", () => {
    expect(evaluateInstagram({ ...p4, hook: "조용히 쉬어 가는 자리 🌿" }, params, ctx).fatal).toBe(true);
    const light = { ...params, emojiPolicy: "light" as const };
    expect(evaluateInstagram({ ...p4, hook: "조용히 쉬어 가는 자리 🌿" }, light, ctx).fatal).toBe(false);
    expect(evaluateInstagram({ ...p4, hook: "쉬어 가는 자리 🌿🌿", body: `${body} 🌿🌿` }, light, ctx).fatal).toBe(true);
  });

  it("body 글자 수: 보통 180~400자, missingInfo 가 있으면 130자부터", () => {
    // 150자 안팎: 180자보다 짧고 130자보다 길다
    const short = "성수동 골목 안 조용한 관리실이에요. 창가 쪽 자리에서 편안하게 쉬어 가실 수 있어요.\n관리받는 동안 차분하게 머무르실 수 있어요. 처음 오셔도 편하게 쉬어 가세요.\n바쁜 하루 끝에 잠시 들러 주세요. 궁금한 점은 편하게 물어봐 주세요.";
    expect(evaluateInstagram({ ...p4, body: short }, params, ctx).fatal).toBe(true);
    expect(evaluateInstagram({ ...p4, body: short, missingInfo: ["사진 설명을 입력해 주세요"] }, params, ctx).fatal).toBe(false);
  });
});

describe("P5 플레이스 검사", () => {
  it("intro: 첫 문장에 상호, 대표 키워드는 개수·띄어쓰기·상호·중복", () => {
    const intro = {
      introText: "예시 피부관리실은 성수동에 있는 피부관리실이에요.\n원장님이 상담부터 관리까지 직접 챙겨요.",
      placeKeywords: ["성수피부관리", "성수역피부관리실", "수분관리", "각질관리", "피부관리"],
      keywordsUsed: ["성수동", "피부관리실", "없는키워드"],
      missingInfo: [],
      notApplied: "",
    };
    const p = { mode: "intro" as const, maxChars: 600, keywordCount: 5 };
    const e = evaluatePlaceIntro(intro, p, ctx);
    expect(e.repairs).toEqual([]);
    expect(e.draft.keywordsUsed).toEqual(["성수동", "피부관리실"]);
    expect(evaluatePlaceIntro({ ...intro, introText: "성수동에 있는 피부관리실이에요." }, p, ctx).fatal).toBe(true);
    expect(evaluatePlaceIntro({ ...intro, placeKeywords: ["예시피부관리실", "성수 피부", "수분관리", "수분관리", "각질관리"] }, p, ctx).fatal).toBe(true);
    // 소개글에는 이벤트·혜택 이야기를 쓰지 않는다
    expect(evaluatePlaceIntro({ ...intro, introText: "예시 피부관리실은 할인 이벤트 중이에요." }, p, ctx).fatal).toBe(true);
  });

  it("news: body 150자 이상, offerAllowed 는 newsTopic 이 event 일 때만", () => {
    const news = { title: "이벤트 소식", body: "첫 방문 손님을 위한 이벤트예요. ".repeat(10), keywordsUsed: [], missingInfo: [], notApplied: "" };
    expect(evaluatePlaceNews(news, { mode: "news", newsTopic: "event", titleMaxChars: 30, bodyMaxChars: 400 }, ctx).fatal).toBe(false);
    expect(evaluatePlaceNews(news, { mode: "news", newsTopic: "notice", titleMaxChars: 30, bodyMaxChars: 400 }, ctx).fatal).toBe(true);
    expect(evaluatePlaceNews({ ...news, body: "짧은 글" }, { mode: "news", newsTopic: "event", titleMaxChars: 30, bodyMaxChars: 400 }, ctx).fatal).toBe(true);
  });
});

describe("P6 이벤트 제안 검사", () => {
  const idea = (over: Partial<P6Idea> = {}): P6Idea => ({
    name: "첫 방문 환영 이벤트",
    target: "처음 오시는 손님",
    benefitType: "discount",
    linkedMenuIds: ["m1", "nope"],
    conditionDraft: "첫 방문 손님 대상, 네이버 예약으로 예약",
    ownerDecides: ["혜택 크기 — 정상가와 차이를 생각해 주세요"],
    promoLine: "처음 오시는 분께 드리는 혜택",
    timingReason: "연말 준비 시즌",
    ...over,
  });

  it("정확히 3개, 없는 메뉴 id 는 뺀다", () => {
    const e = evaluateEventIdeas({ ideas: [idea(), idea({ benefitType: "gift", name: "선물 관리권" }), idea({ benefitType: "offPeak", name: "평일 낮 관리" })], notApplied: "" }, ctx);
    expect(e.fatal).toBe(false);
    expect(e.draft.ideas[0].linkedMenuIds).toEqual(["m1"]);
  });

  it("리뷰·후기 작성 조건, 숫자, 빈 ownerDecides 는 그 안을 지우고 다시", () => {
    const e = evaluateEventIdeas(
      {
        ideas: [idea({ conditionDraft: "리뷰 작성 시 적용" }), idea({ name: "30% 할인 이벤트" }), idea({ ownerDecides: [] })],
        notApplied: "",
      },
      ctx,
    );
    expect(e.draft.ideas).toHaveLength(0);
    expect(e.fatal).toBe(true);
    expect(e.repairs.map((r) => r.path)).toEqual(expect.arrayContaining(["ideas[0].conditionDraft", "ideas[1].name", "ideas[2].ownerDecides"]));
  });

  it("calendar 기념일 이름에 든 숫자만 허용", () => {
    const withCalendar = makeCheckContext(data, { extraAllowedNumberTerms: ["3·1절"] });
    const one = idea({ name: "3·1절 맞이 관리" });
    expect(evaluateEventIdeas({ ideas: [one, one, one], notApplied: "" }, withCalendar).repairs.some((r) => r.path.endsWith(".name"))).toBe(false);
  });
});

describe("P10 리뷰 답글 검사", () => {
  it("보상·대가 표현은 지운다", () => {
    const e = evaluateReviewReply(
      { sentiment: "negative", candidates: ["불편을 드려 죄송합니다. 다음 방문 때 서비스로 드릴게요.", "불편을 드려 죄송합니다. 매장으로 연락 주세요."], ownerNote: "", notApplied: "" },
      { count: 2, maxChars: 150 },
      ctx,
    );
    expect(e.draft.candidates).toEqual(["불편을 드려 죄송합니다. 매장으로 연락 주세요."]);
    expect(e.short).toBe(true);
    expect(e.fatal).toBe(false);
  });

  it("리뷰 원문에서 이름·전화번호·이메일·아이디를 지운다", () => {
    const scrubbed = scrubReviewText("김민지님 소개로 왔어요. 원장님 최고! 010-1234-5678, a@b.com @insta_id 김**");
    expect(scrubbed).toBe("고객님 소개로 왔어요. 원장님 최고! (전화번호), (이메일) (아이디) (닉네임)");
    expect(scrubReviewText("가".repeat(2000))).toHaveLength(1000);
  });
});
