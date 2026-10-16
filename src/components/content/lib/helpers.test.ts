import { describe, expect, it } from "vitest";
import { shopSchema } from "@/lib/types";
import { toContentShop } from "./contentShop";
import { ideaToText } from "./ideas";
import { withTopicJosa } from "./labels";
import { formatMonthDay, toSuggestView } from "./monthlyView";
import { EMPTY_NOTICE, toNotice } from "./notice";

describe("toContentShop — 화면에 보내는 가게 값", () => {
  const shop = shopSchema.parse({
    id: "s1",
    ownerUid: "owner-uid-secret",
    managerUid: "manager-uid",
    name: "가게",
    address: "서울 어딘가 123",
    ownerMemo: "원장님 메모",
    managerMemo: "매니저 메모",
    menus: [
      { id: "m2", name: "둘째", order: 2, price: 50000 },
      { id: "m1", name: "첫째", description: "설명", order: 1, price: 70000 },
    ],
    photos: [
      { id: "p1", kind: "interior", storagePath: "a", url: "https://example.com/a.jpg", note: "창가" },
      { id: "p2", kind: "interior", storagePath: "b", url: "javascript:alert(1)" },
    ],
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  });
  const view = toContentShop(shop);

  it("메모·주인 uid·주소·가격은 넣지 않는다", () => {
    const json = JSON.stringify(view);
    expect(json).not.toContain("메모");
    expect(json).not.toContain("owner-uid-secret");
    expect(json).not.toContain("manager-uid");
    expect(json).not.toContain("어딘가");
    expect(json).not.toContain("70000");
  });
  it("메뉴는 순서대로, 설명이 있는지만", () => {
    expect(view.menus.map((m) => [m.id, m.hasDescription])).toEqual([
      ["m1", true],
      ["m2", false],
    ]);
  });
  it("https 가 아닌 사진 주소는 버린다", () => {
    expect(view.photos.map((p) => p.id)).toEqual(["p1"]);
    expect(view.hasSpaceInfo).toBe(true);
  });
});

describe("toNotice", () => {
  it("빈 날짜는 null, 내용이 없으면 오류 문장", () => {
    expect(toNotice({ ...EMPTY_NOTICE, text: "쉬어요" })).toEqual({
      ok: true,
      notice: { kind: "휴무", text: "쉬어요", startDate: null, endDate: null },
    });
    expect(toNotice(EMPTY_NOTICE)).toEqual({ ok: false, message: "공지 내용을 써 주세요." });
    expect(toNotice({ ...EMPTY_NOTICE, text: "쉬어요", startDate: "2026-10-27", endDate: "2026-10-26" })).toMatchObject({ ok: false });
  });
});

describe("ideaToText", () => {
  it("가게 정보 > 이벤트에 옮겨 적을 글 (메뉴 id 는 이름으로)", () => {
    const text = ideaToText(
      {
        name: "첫 방문 이벤트",
        target: "처음 오시는 분",
        benefitType: "discount",
        linkedMenuIds: ["m1", "nope"],
        conditionDraft: "첫 방문 손님 대상",
        ownerDecides: ["혜택 크기 — 정상가와 차이를 생각해 주세요"],
        promoLine: "처음 오시는 분께",
        timingReason: "가을",
      },
      [{ id: "m1", name: "수분 관리", hasDescription: true, isSignature: true }],
    );
    expect(text).toContain("이벤트 이름: 첫 방문 이벤트");
    expect(text).toContain("적용 메뉴: 수분 관리");
    expect(text).toContain("혜택 종류: 할인");
    expect(text).toContain("- 혜택 크기");
    expect(text).not.toContain("nope");
  });
});

describe("이번 달 올릴 거리 보기", () => {
  it("모양이 맞는 추천만 보여 주고 모르는 주제는 안전한 값으로", () => {
    const view = toSuggestView({
      monthGoal: { goal: "대표 관리 알리기", reason: "시그니처" },
      weeks: [{ weekIndex: 1, theme: "첫 주", instagramPosts: [{ suggestedDate: "2026-10-20", topic: "weird", detail: "소개" }] }],
      ownerAsks: ["사진"],
    });
    expect(view?.weeks[0].instagramPosts[0].topic).toBe("seasonalTip");
    expect(view?.weeks[0].instagramPosts[0].menuId).toBe("");
    expect(toSuggestView(null)).toBeNull();
    expect(toSuggestView({ weeks: [] })).toBeNull();
  });
  it("날짜 표시", () => {
    expect(formatMonthDay("2026-10-20")).toBe("10월 20일(화)");
    expect(formatMonthDay("bad")).toBe("");
  });
});

describe("withTopicJosa", () => {
  it("받침에 따라 은/는", () => {
    expect(withTopicJosa("인스타그램 게시물")).toBe("인스타그램 게시물은");
    expect(withTopicJosa("플레이스")).toBe("플레이스는");
    expect(withTopicJosa("이번 달 올릴 거리")).toBe("이번 달 올릴 거리는");
  });
});
