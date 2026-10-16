import { describe, expect, it } from "vitest";
import { regionSchema } from "@/lib/types";
import { eventUsability, menuUsability, topicAvailability } from "./topics";
import type { ContentEvent, ContentShop } from "./types";

const event: ContentEvent = {
  id: "e1",
  title: "가을 이벤트",
  benefitText: "첫 방문 혜택",
  conditions: "",
  target: "",
  startDate: "2026-10-01",
  endDate: "2026-11-30",
  active: true,
  benefitType: "discount",
};

const emptyShop: ContentShop = {
  id: "s1",
  name: "가게",
  category: "피부관리실",
  region: regionSchema.parse({}),
  booking: { channel: "none", url: "", phone: "" },
  phone: "",
  hasSpaceInfo: false,
  menus: [],
  events: [],
  photos: [],
};

describe("eventUsability", () => {
  const today = "2026-10-16";
  it("혜택·기간이 있고 진행 중이면 쓸 수 있다", () => {
    expect(eventUsability(event, today).usable).toBe(true);
  });
  it("혜택이나 기간이 비면 못 쓴다 (P6: 혜택 크기와 기간을 채우기 전에는 게시물을 만들 수 없음)", () => {
    expect(eventUsability({ ...event, benefitText: " " }, today)).toEqual({ usable: false, reason: "혜택을 먼저 채워 주세요" });
    expect(eventUsability({ ...event, endDate: null }, today).usable).toBe(false);
  });
  it("끝났거나 꺼 둔 이벤트는 못 쓴다", () => {
    expect(eventUsability({ ...event, endDate: "2026-10-15" }, today).usable).toBe(false);
    expect(eventUsability({ ...event, active: false }, today).usable).toBe(false);
  });
});

describe("topicAvailability", () => {
  it("근거 데이터가 없으면 그 주제를 막고 무엇을 넣을지 알려 준다", () => {
    const a = topicAvailability(emptyShop, "2026-10-16");
    expect(a.eventPromo.usable).toBe(false);
    expect(a.eventPromo.reason).toContain("이벤트");
    expect(a.menuSpotlight.usable).toBe(false);
    expect(a.spaceIntro.usable).toBe(false);
    expect(a.seasonalTip.usable).toBe(true);
    expect(a.notice.usable).toBe(true);
  });
  it("데이터가 있으면 열린다", () => {
    const shop = { ...emptyShop, hasSpaceInfo: true, events: [event], menus: [{ id: "m1", name: "수분 관리", hasDescription: true, isSignature: true }] };
    const a = topicAvailability(shop, "2026-10-16");
    expect(a.eventPromo.usable && a.menuSpotlight.usable && a.spaceIntro.usable).toBe(true);
  });
  it("설명 없는 메뉴는 메뉴 소개를 못 쓴다", () => {
    expect(menuUsability({ id: "m4", name: "원데이", hasDescription: false, isSignature: false }).usable).toBe(false);
  });
});
