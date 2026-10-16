import { describe, expect, it } from "vitest";
import { CONTENT_SCHEMAS, createPostSchema, idSchema, listPostsQuerySchema, noticeFormSchema, updatePostSchema } from "./postSchemas";

describe("idSchema", () => {
  it("Firestore 경로를 깨뜨리는 글자를 막는다", () => {
    expect(idSchema.safeParse("example-shop").success).toBe(true);
    expect(idSchema.safeParse("a/b").success).toBe(false);
    expect(idSchema.safeParse("../x").success).toBe(false);
    expect(idSchema.safeParse("").success).toBe(false);
  });
});

describe("instagram content", () => {
  const valid = { topic: "seasonalTip", hook: "첫 줄", body: "본문\n둘째 줄", hashtags: ["#성수피부관리", "성수 피부관리", "수분관리"] };

  it("제어 문자·보이지 않는 글자를 지우고 해시태그를 정리한다", () => {
    const parsed = CONTENT_SCHEMAS.instagram.parse({ ...valid, hook: "첫\u0007 줄\u202E", body: "본문\r\n\r\n\r\n끝" });
    expect(parsed.hook).toBe("첫 줄");
    expect(parsed.body).toBe("본문\n\n끝");
    expect(parsed.hashtags).toEqual(["성수피부관리", "수분관리"]);
    expect(parsed.eventId).toBe("");
  });

  it("모르는 키(조립된 캡션 등)는 받지 않는다", () => {
    expect(CONTENT_SCHEMAS.instagram.safeParse({ ...valid, caption: "화면이 만든 캡션" }).success).toBe(false);
  });

  it("모르는 주제·너무 긴 글은 거절", () => {
    expect(CONTENT_SCHEMAS.instagram.safeParse({ ...valid, topic: "hack" }).success).toBe(false);
    expect(CONTENT_SCHEMAS.instagram.safeParse({ ...valid, body: "가".repeat(2001) }).success).toBe(false);
  });

  it("첫 줄과 본문이 모두 비면 거절", () => {
    expect(CONTENT_SCHEMAS.instagram.safeParse({ ...valid, hook: " ", body: "\n" }).success).toBe(false);
  });
});

describe("noticeFormSchema", () => {
  it("공지 종류는 정해진 것만, 날짜는 진짜 날짜만, 끝이 시작보다 빠르면 거절", () => {
    expect(noticeFormSchema.safeParse({ kind: "휴무", text: "쉬어요", startDate: "2026-10-26", endDate: null }).success).toBe(true);
    expect(noticeFormSchema.safeParse({ kind: "<b>", text: "쉬어요" }).success).toBe(false);
    expect(noticeFormSchema.safeParse({ kind: "휴무", text: "쉬어요", startDate: "2026-02-30" }).success).toBe(false);
    expect(noticeFormSchema.safeParse({ kind: "휴무", text: "쉬어요", startDate: "2026-10-27", endDate: "2026-10-26" }).success).toBe(false);
    expect(noticeFormSchema.safeParse({ kind: "휴무", text: "  " }).success).toBe(false);
  });
});

describe("review reply / event ideas", () => {
  it("리뷰 원문이 비면 거절, 1,000자 넘으면 거절", () => {
    expect(CONTENT_SCHEMAS.reviewReply.safeParse({ reviewText: "", sentiment: "positive" }).success).toBe(false);
    expect(CONTENT_SCHEMAS.reviewReply.safeParse({ reviewText: "가".repeat(1001), sentiment: "positive" }).success).toBe(false);
  });
  it("고른 안 번호가 목록 밖이면 거절", () => {
    const idea = {
      name: "첫 방문 이벤트",
      target: "처음 오시는 분",
      benefitType: "discount",
      conditionDraft: "첫 방문 손님 대상",
      ownerDecides: ["혜택 크기"],
      promoLine: "처음 오시는 분께",
      timingReason: "가을",
    };
    expect(CONTENT_SCHEMAS.eventIdeas.safeParse({ yearMonth: "2026-11", ideas: [idea], chosenIndex: 0 }).success).toBe(true);
    expect(CONTENT_SCHEMAS.eventIdeas.safeParse({ yearMonth: "2026-11", ideas: [idea], chosenIndex: 2 }).success).toBe(false);
  });
});

describe("요청 모양", () => {
  it("POST 는 정해진 키만 (plan·ownerUid 같은 값은 거절)", () => {
    expect(createPostSchema.safeParse({ shopId: "s1", kind: "instagram", content: {} }).success).toBe(true);
    expect(createPostSchema.safeParse({ shopId: "s1", kind: "instagram", content: {}, plan: "premium" }).success).toBe(false);
    expect(createPostSchema.safeParse({ shopId: "s1", kind: "other", content: {} }).success).toBe(false);
  });
  it("PATCH 는 바꿀 것이 하나는 있어야 한다", () => {
    expect(updatePostSchema.safeParse({ shopId: "s1" }).success).toBe(false);
    expect(updatePostSchema.safeParse({ shopId: "s1", status: "posted" }).success).toBe(true);
  });
  it("GET 목록 한도는 1~50", () => {
    expect(listPostsQuerySchema.parse({ shopId: "s1" }).limit).toBe(30);
    expect(listPostsQuerySchema.safeParse({ shopId: "s1", limit: "500" }).success).toBe(false);
  });
});
