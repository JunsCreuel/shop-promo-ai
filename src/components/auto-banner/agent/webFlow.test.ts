import { describe, expect, it } from "vitest";
import { askOf, chatTurns, currentTurn, type ChatState, type TurnId } from "./chatFlow";
import {
  PLACE_BOX_RATIO,
  benefitExample,
  eventSafe,
  eventSafeSlots,
  placeBoxClass,
  webChoices,
  webGuess,
  webItemGuess,
  webLooks,
  webSituationText,
} from "./webFlow";
import { lookChoices } from "../fullEngine";
import { WEB_PLACES, placeRatio } from "../webPlaces";
import { EMPTY_BRIEF, briefText, missingOf } from "../brief";
import { EMPTY_SHOP } from "../options";

/** 웹배너 문답 (P-028 C, 2026-12-01 대표 "업종 대신 이벤트 종류" · 팀장 "어디에 올리실 거예요? → 어떤 상품을 파세요? → 어떤 이벤트인가요? → 할인율 · 기간 · 조건 · 상품 사진") */
const base: ChatState = {
  personal: false,
  web: true,
  brief: { industry: "food", situation: "", content: "", extra: {} },
  name: "",
  photoCount: 0,
  offer: { benefit: "", period: "" },
  skipped: new Set(),
};
const at = (s: ChatState) => currentTurn(chatTurns(s), s, null).id;
const skip = (s: ChatState, ...ids: TurnId[]): ChatState => ({
  ...s,
  skipped: new Set([...s.skipped, ...ids]),
});

describe("웹배너 차례", () => {
  it("업종 · 홍보 대신 올릴 곳 → 파는 상품 → 이벤트 → 혜택 → 기간 → 조건 → 상품 사진 → 이름 → 확인 (가입 때 고른 업종이 있어도 묻지 않음)", () => {
    expect(chatTurns(base).map((t) => t.id)).toEqual([
      "content",
      "place",
      "item",
      "event",
      "benefit",
      "period",
      "cond",
      "photo",
      "name",
      "confirm",
    ]);
    expect(chatTurns({ ...base, personal: true }).map((t) => t.id)).toEqual(
      chatTurns(base).map((t) => t.id),
    );
    const wrote = { ...base, brief: { ...base.brief, content: "겨울 니트 기획전" } };
    expect(at(wrote)).toBe("place");
    expect(askOf({ id: "place" }, wrote)).toBe("게시 용도");
    const placed = { ...wrote, brief: { ...wrote.brief, extra: { webPlace: "delivery" } } };
    expect(at(placed)).toBe("item");
    expect(askOf({ id: "item" }, placed)).toBe("어떤 상품으로 제작을 원하시나요?");
    const item = {
      ...placed,
      brief: { ...placed.brief, extra: { ...placed.brief.extra, webItem: "여성 니트" } },
    };
    expect(at(item)).toBe("event");
    expect(askOf({ id: "event" }, item)).toBe("어떤 이벤트로 제작을 원하시나요?");
  });

  it("가게 홍보 id 는 이벤트로 치지 않는다 (웹배너 이벤트 id 만)", () => {
    const s = {
      ...base,
      brief: {
        ...base.brief,
        content: "x",
        situation: "food-new",
        extra: { webPlace: "web", webItem: "니트" },
      },
    };
    expect(at(s)).toBe("event");
    expect(at({ ...s, brief: { ...s.brief, situation: "web-coupon" } })).toBe("benefit");
  });

  it("알릴 내용에서 옮겨 둔 혜택 · 기간은 다시 묻지 않고, 조건 · 사진은 '따로 없어요'로 넘김", () => {
    const s: ChatState = {
      ...base,
      brief: {
        ...base.brief,
        content: "30% 할인 12월 1일~7일",
        situation: "web-sale",
        extra: { webPlace: "web", webItem: "니트" },
      },
      offer: { benefit: "30% 할인", period: "12월 1일~7일" },
    };
    expect(at(s)).toBe("cond");
    expect(askOf({ id: "photo" }, s)).toBe("상품 사진 추가를 원하시나요?");
    expect(at(skip(s, "cond"))).toBe("photo");
    expect(at(skip(s, "cond", "photo"))).toBe("name");
    expect(at({ ...skip(s, "cond", "photo"), name: "니트공방" })).toBe("confirm");
  });

  it("알릴 내용은 선택 — 따로 없어요로 넘기면 올릴 곳부터", () => {
    expect(at(skip(base, "content"))).toBe("place");
    expect(
      askOf({ id: "content" }, { ...base, brief: { ...base.brief, situation: "web-sale" } }),
    ).toBe("홍보물 직접 제작");
  });
});

describe("웹배너 디자인", () => {
  it("고르는 목록 = 웹배너 틀 셋뿐 (음식점 · 카페 · 헬스 디자인 없음), 늘리는 크기는 반반을 뺌", () => {
    // P-028 F: 새 틀 여섯이 앞, 빛나는 숫자는 아직 없음
    // P-032 ②: 양쪽 글 + 가운데 상품은 사진이 없으면 맨 뒤, 사진이 있으면 둘째 (설명 문장 없이 순서로)
    expect(webChoices(undefined)).toEqual([
      "wbmotif",
      "wbphoto",
      "wbcircle",
      "wbsale",
      "wbweek",
      "wbdeliver",
      "wbside",
      "wbcenter",
      "wbsplit",
      "wbbridge",
    ]);
    expect(webChoices(undefined, true).slice(0, 2)).toEqual(["wbmotif", "wbbridge"]);
    expect(webChoices(undefined)).not.toContain("wbglow");
    expect(webChoices("mallpc")).not.toContain("wbsplit");
  });
  it("그릴 칸: 고른 것 먼저, 남은 칸은 이벤트 추천 — 서로 다른 디자인, 목록에 없는 디자인은 빠짐", () => {
    const four = webLooks([], 4, "web-coupon", "web");
    expect(four[0]).toBe("wbcenter");
    expect(new Set(four).size).toBe(4);
    expect(webLooks(["wbsplit"], 2, "web-coupon", "web")).toEqual(["wbsplit", "wbcenter"]);
    // 파는 상품 종류 (포스터 디자인팀 P-030 webGoods): 패션 신상품은 문양 바탕 · 붓글씨 대신 반반 · 글 + 상품
    expect(webLooks([], 2, "web-new", "web", "린넨 셔츠")).toEqual(["wbsplit", "wbside"]);
    expect(webLooks([], 2, "web-new", "web")).toEqual(["wbmotif", "wbphoto"]);
    // 사장님 상품 사진이 있으면 병 · 용기 상품은 양쪽 글 + 가운데 상품이 둘째 칸 (P-030, 고르는 목록에는 시험 뒤)
    expect(webLooks([], 2, "web-sale", "web", "수분크림", true)).toEqual(["wbsale", "wbbridge"]);
    expect(webChoices(undefined)).toContain("wbbridge");
    expect(webLooks(["studio", "wbsplit"], 2, "web-coupon", "mallpc")).toEqual([
      "wbcenter",
      "wbside",
    ]);
  });
});

describe("늘리는 크기 · 이벤트에 안 맞는 틀", () => {
  it("늘리는 크기(카카오 · PC 메인 · 모바일)에서는 반반 · 풀 사진을 고를 수도 그릴 수도 없다 (서버 400 전에)", () => {
    for (const place of ["kakao", "mallpc", "mallmobile"]) {
      expect(webChoices(place), place).not.toContain("wbsplit");
      const four = webLooks(["wbsplit"], 4, "web-coupon", place);
      expect(four, place).not.toContain("wbsplit");
      expect(four, place).not.toContain("bleed");
    }
    expect(webChoices("delivery")).toContain("wbsplit");
  });
  it("개인 탭(온라인 피드) · 웹배너 이벤트면 스티커를 목록에서 빼고, 그릴 칸은 컬러 블록으로 (포스터 디자인팀 edb2f2a)", () => {
    const base = lookChoices("", undefined, "sns");
    expect(base).toContain("sticker");
    expect(eventSafe(base, { personal: true, situation: "" })).not.toContain("sticker");
    expect(eventSafe(base, { personal: false, situation: "web-sale" })).not.toContain("sticker");
    expect(eventSafe(base, { personal: false, situation: "food-new" })).toContain("sticker");
    expect(eventSafeSlots(["studio", "sticker"], { personal: true, situation: "" }, base)).toEqual([
      "studio",
      "block",
    ]);
    // 컬러 블록이 이미 있으면 목록의 다음 디자인으로 (같은 틀 두 칸 없음)
    const two = eventSafeSlots(["block", "sticker"], { personal: true, situation: "" }, base);
    expect(two[0]).toBe("block");
    expect(two[1]).not.toBe("sticker");
    expect(two[1]).not.toBe("block");
    expect(eventSafeSlots(["sticker"], { personal: false, situation: "cafe-new" }, base)).toEqual([
      "sticker",
    ]);
  });
});

describe("결과 칸 비율 = 올릴 곳 크기 (서버가 늘린 그림이 잘리지 않게)", () => {
  it("늘리는 곳은 모두 칸 비율이 있고 webPlaces 늘린 비율과 같다, 16:9 그대로인 곳은 없음", () => {
    for (const p of WEB_PLACES) {
      if (Math.abs(placeRatio(p) - 16 / 9) < 0.01) expect(placeBoxClass(p.id), p.id).toBeNull();
      else expect(PLACE_BOX_RATIO[p.id], p.id).toBeCloseTo(placeRatio(p), 2);
    }
    expect(placeBoxClass("delivery")).toBe("aspect-[16/7]");
    expect(placeBoxClass(undefined)).toBeNull();
  });
});

describe("웹배너 주문서", () => {
  const brief = {
    ...EMPTY_BRIEF,
    industry: "food" as const,
    situation: "web-coupon",
    extra: { webItem: "여성 니트", webCond: "5만 원 이상 구매 시" },
  };
  it("분석 글: 업종 대신 이벤트 · 파는 상품 · 조건", () => {
    const t = briefText(
      { ...EMPTY_SHOP, name: "니트공방", benefit: "5,000원 쿠폰" },
      brief,
      "event",
      "web",
    );
    expect(t).toContain("이벤트: 쿠폰");
    expect(t).toContain("파는 상품: 여성 니트");
    expect(t).toContain("조건: 5만 원 이상 구매 시");
    expect(t).not.toContain("업종");
  });
  it("빠진 칸: 업종 · 알릴 내용은 묻지 않고, 파는 상품 · 가게 이름만", () => {
    expect(missingOf({ ...EMPTY_SHOP }, { ...EMPTY_BRIEF }, 0, false, true)).toEqual([
      "파는 상품",
      "가게 이름",
    ]);
    expect(missingOf({ ...EMPTY_SHOP, name: "니트공방" }, brief, 0, false, true)).toEqual([]);
  });
  it("조건은 사장님 줄로 밑그림에 그대로, 혜택 예시는 이벤트마다", () => {
    expect(webSituationText(brief)?.points).toEqual(["5만 원 이상 구매 시"]);
    expect(webSituationText({ extra: {} })).toBeNull();
    expect(benefitExample("web-coupon")).toBe("5,000원 할인 쿠폰");
  });
});

/** P-029 A 3 (2026-12-01 손님 시험): 웹배너 부탁 글의 올릴 곳 · 이벤트 낱말 */
describe("웹배너 부탁 글 낱말 (P-029 A)", () => {
  it("분명한 낱말만 고른다 (스마트스토어처럼 크기가 갈리는 곳은 묻는다)", () => {
    expect(webGuess("배민 가게 배너 쿠폰 이벤트")).toEqual({
      place: "delivery",
      event: "web-coupon",
    });
    expect(webGuess("카카오 광고 1+1")).toEqual({ place: "kakao", event: "web-1plus1" });
    expect(webGuess("스마트스토어 겨울 세일 배너")).toEqual({ event: "web-sale" });
    expect(webGuess("신상 입고 배너")).toEqual({ event: "web-new" });
    expect(webGuess("배너 만들어 줘")).toEqual({});
  });
});

describe("웹배너 파는 상품 낱말 (P-029 A 후속)", () => {
  it("가게 이름 속 음식 이름도 상품으로 (엄마떡볶이 → 떡볶이), 없으면 없음", () => {
    expect(webItemGuess("엄마떡볶이 처음 주문 3,000원 쿠폰")).toBe("떡볶이");
    expect(webItemGuess("치킨 배달 쿠폰")).toBe("치킨");
    expect(webItemGuess("겨울 세일 배너")).toBeUndefined();
  });
  it("미리 채운 상품은 '○○ 맞나요?'로 확인만", () => {
    const s = {
      ...skip(base, "content"),
      brief: { ...base.brief, extra: { webPlace: "delivery", webItem: "떡볶이" } },
      itemOk: false,
    };
    expect(at(s)).toBe("item");
    expect(askOf({ id: "item" }, s)).toBe("떡볶이 맞나요?");
    expect(at({ ...s, itemOk: true })).not.toBe("item");
  });
});
