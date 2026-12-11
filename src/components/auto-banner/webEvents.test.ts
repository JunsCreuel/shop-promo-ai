import { describe, expect, it } from "vitest";
import { WEB_LOOKS, WEB_REAL_LOOKS } from "@/components/admin/fullDraft";
import { situationById } from "./situations";
import { WEB_EVENTS, isWebEventId, webEventById, webEventHint, webEventLooks } from "./webEvents";

/** P-027 (2026-12-01 대표 "보통 웹배너라 하면 이벤트, 온라인 사업자, 쇼핑몰 광고"): 약속 docs/agents/round1/P-027-web-banner.md 1장 */
describe("웹배너 이벤트 표", () => {
  it("약속한 8가지 id · 이름 · 주인공", () => {
    expect(WEB_EVENTS.map((e) => [e.id, e.label, e.hero])).toEqual([
      ["web-sale", "할인 · 기획전", "number"],
      ["web-1plus1", "1+1", "number"],
      ["web-coupon", "쿠폰", "number"],
      ["web-point", "적립 · 포인트", "number"],
      ["web-attend", "출석 이벤트", "info"],
      ["web-new", "신상품 · 입고", "product"],
      ["web-brand", "브랜드데이", "product"],
      ["web-signup", "회원가입 혜택", "number"],
    ]);
  });
  // 2026-12-01 운영 시험 8장 뒤 팀장 "알아서 기본 순서를 새 틀 쪽으로"
  it("기본 디자인 틀은 웹배너 틀만, 앞이 먼저 (할인 = 할인 크게 → 원형 사진 · 신상품 = 문양 바탕 → 사진 + 붓글씨)", () => {
    expect(webEventById("web-sale")?.looks).toEqual(["wbsale", "wbcircle"]);
    expect(webEventById("web-new")?.looks).toEqual(["wbmotif", "wbphoto"]);
    expect(webEventById("web-coupon")?.looks).toEqual(["wbcenter", "wbsplit"]);
    for (const e of WEB_EVENTS)
      for (const l of e.looks)
        expect([...WEB_LOOKS, ...WEB_REAL_LOOKS], `${e.id} ${l}`).toContain(l);
    // 빛나는 숫자는 아직 손님 목록 밖이라 기본 틀에 없음
    expect(WEB_EVENTS.some((e) => (e.looks as readonly string[]).includes("wbglow"))).toBe(false);
  });
  it("가게 상황 id 와 겹치지 않고, 모르는 id 는 없음", () => {
    for (const e of WEB_EVENTS) {
      expect(situationById(e.id), e.id).toBeUndefined();
      expect(isWebEventId(e.id)).toBe(true);
    }
    expect(webEventById("food-new")).toBeUndefined();
    expect(webEventById(undefined)).toBeUndefined();
    expect(isWebEventId("food-new")).toBe(false);
  });
  it("서버 상황 줄(SituationHint) 꼴로", () => {
    expect(webEventHint("web-coupon")).toEqual({ id: "web-coupon", label: "쿠폰", hero: "number" });
    expect(webEventHint("x")).toBeUndefined();
  });
  it("알아서 n칸: 이벤트 기본 틀 → 남은 웹배너 틀 → 예전 가로 디자인, 같은 틀 두 칸 없음", () => {
    expect(webEventLooks("web-sale", 2)).toEqual(["wbsale", "wbcircle"]);
    expect(webEventLooks("web-sale", 4)).toEqual(["wbsale", "wbcircle", "wbside", "wbcenter"]);
    expect(webEventLooks("web-point", 2)).toEqual(["wbcenter", "wbside"]);
    const four = webEventLooks("web-coupon", 4);
    expect(four.slice(0, 2)).toEqual(["wbcenter", "wbsplit"]);
    expect(new Set(four).size).toBe(4);
    expect(webEventLooks("모름", 2)).toEqual(["wbside", "wbcenter"]);
  });
  // P-030 (2026-12-01 레퍼런스 세트): 패션 신상품에 전통 문양 · 붓글씨가 먼저 나오던 것
  it("상품 종류를 알면 안 맞는 틀을 빼고 그 종류에 먼저 쓸 틀을 이벤트 틀 뒤에", () => {
    expect(webEventLooks("web-new", 2, "fashion")).toEqual(["wbsplit", "wbside"]);
    expect(webEventLooks("web-sale", 3, "beauty")).toEqual(["wbsale", "wbside", "wbweek"]);
    expect(webEventLooks("web-new", 2, "food")).toEqual(["wbmotif", "wbphoto"]);
    expect(webEventLooks("web-sale", 2)).toEqual(["wbsale", "wbcircle"]);
    expect(new Set(webEventLooks("web-coupon", 5, "living")).size).toBe(5);
  });
  // P-030 2026-12-01 대표 레퍼런스 "요런 디자인은 못 따라 하나?" → 팀장 "상품 사진이 있을 때만 알아서 후보에"
  it("양쪽 글 + 가운데 상품은 사장님 사진이 있고 병 · 용기 상품일 때만 둘째 칸", () => {
    expect(webEventLooks("web-sale", 2, "beauty", true)).toEqual(["wbsale", "wbbridge"]);
    expect(webEventLooks("web-sale", 2, "beauty")).toEqual(["wbsale", "wbside"]);
    expect(webEventLooks("web-new", 3, "fashion", true)).not.toContain("wbbridge");
    expect(webEventLooks("web-sale", 3, undefined, true)).not.toContain("wbbridge");
  });
});
