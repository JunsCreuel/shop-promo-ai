import { describe, expect, it } from "vitest";
import {
  isSubscriptionUsable,
  postSchema,
  shopSchema,
  subscriptionSchema,
  toPublicSubscription,
} from "@/lib/types";

describe("shopSchema", () => {
  it("빠진 필드는 기본값으로 채운다 (예전 문서도 안전하게 읽힘)", () => {
    const shop = shopSchema.parse({ id: "s1", ownerUid: "u1", createdAt: "t", updatedAt: "t" });
    expect(shop.region.searchNames).toEqual([]);
    expect(shop.booking.channel).toBe("none");
    expect(shop.status).toBe("draft");
    expect(shop.plan).toBe("lite");
    expect(shop.menus).toEqual([]);
    expect(shop.firstVisitFacts.menWelcome).toBe("");
  });

  it("메뉴 가격은 정수 원 단위, 없으면 null", () => {
    const shop = shopSchema.parse({
      id: "s1",
      ownerUid: "u1",
      createdAt: "t",
      updatedAt: "t",
      menus: [{ id: "m1", name: "수분 관리" }],
    });
    expect(shop.menus[0].price).toBeNull();
    expect(() =>
      shopSchema.parse({
        id: "s1",
        ownerUid: "u1",
        createdAt: "t",
        updatedAt: "t",
        menus: [{ id: "m1", name: "x", price: -1 }],
      }),
    ).toThrow();
  });
});

describe("subscription", () => {
  const base = subscriptionSchema.parse({
    shopId: "s1",
    plan: "lite",
    status: "active",
    billingKeyRef: "secret-ref",
    customerKey: "cust",
    createdAt: "t",
    updatedAt: "t",
  });

  it("화면용으로 바꾸면 결제 키가 빠진다", () => {
    const pub = toPublicSubscription(base) as Record<string, unknown>;
    expect(pub.billingKeyRef).toBeUndefined();
    expect(pub.customerKey).toBeUndefined();
    expect(pub.plan).toBe("lite");
  });

  it("이용 가능 여부", () => {
    const now = new Date("2026-10-16T00:00:00Z");
    expect(isSubscriptionUsable(null, now)).toBe(false);
    expect(isSubscriptionUsable({ status: "manual", currentPeriodEnd: null }, now)).toBe(true);
    expect(isSubscriptionUsable({ status: "past_due", currentPeriodEnd: null }, now)).toBe(true);
    expect(
      isSubscriptionUsable({ status: "canceled", currentPeriodEnd: "2026-10-20T00:00:00Z" }, now),
    ).toBe(true);
    expect(
      isSubscriptionUsable({ status: "canceled", currentPeriodEnd: "2026-10-01T00:00:00Z" }, now),
    ).toBe(false);
  });
});

describe("postSchema", () => {
  it("kind 에 따라 content 모양을 검사한다", () => {
    const post = postSchema.parse({
      id: "p1",
      kind: "placeIntro",
      triggeredBy: "owner",
      createdAt: "t",
      updatedAt: "t",
      content: { introText: "소개글" },
    });
    expect(post.kind).toBe("placeIntro");
    expect(post.status).toBe("draft");
    expect(() =>
      postSchema.parse({
        id: "p1",
        kind: "instagram",
        triggeredBy: "owner",
        createdAt: "t",
        updatedAt: "t",
        content: {},
      }),
    ).toThrow();
  });
});
