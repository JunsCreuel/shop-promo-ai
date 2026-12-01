import { describe, expect, it } from "vitest";
import { WEB_LOOKS } from "@/components/admin/fullDraft";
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
  it("기본 디자인 틀은 웹배너 틀만, 앞이 먼저", () => {
    expect(webEventById("web-sale")?.looks).toEqual(["wbcenter", "wbside"]);
    expect(webEventById("web-new")?.looks).toEqual(["wbside", "wbsplit"]);
    for (const e of WEB_EVENTS) for (const l of e.looks) expect(WEB_LOOKS, `${e.id} ${l}`).toContain(l);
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
    expect(webEventLooks("web-sale", 2)).toEqual(["wbcenter", "wbside"]);
    expect(webEventLooks("web-point", 2)).toEqual(["wbcenter", "wbside"]);
    const four = webEventLooks("web-coupon", 4);
    expect(four.slice(0, 2)).toEqual(["wbcenter", "wbsplit"]);
    expect(new Set(four).size).toBe(4);
    expect(webEventLooks("모름", 2)).toEqual(["wbside", "wbcenter"]);
  });
});
