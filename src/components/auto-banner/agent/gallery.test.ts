import { describe, expect, it } from "vitest";
import { INDUSTRY_LOOK_REFS, lookImage } from "../fullEngine";
import { situationById } from "../situations";
import {
  GALLERY,
  POSTER_SITUATION,
  cardTitle,
  galleryTabs,
  shopChoices,
  suggestionFor,
  tabCards,
  type GalleryContext,
  type GalleryGoods,
} from "./gallery";
import { cleanSample } from "./sampleCopy";
import { webChoices } from "./webFlow";

/** P-028 E 디자인 갤러리 (2026-12-01 대표 Genspark 갤러리 "이런 식으로 세분화") */
const ctx = (o: Partial<GalleryContext> = {}): GalleryContext => ({
  size: "a2",
  industry: "",
  situation: "",
  personal: false,
  choicesFor: (g: GalleryGoods, ind) => (g === "web" ? webChoices(undefined) : shopChoices(g, ind)),
  autoLooks: [],
  ...o,
});

describe("견본 표", () => {
  it("열린 업종의 깨끗한 포스터 견본은 모두 상황이 붙어 있고, 그 상황은 그 업종 것", () => {
    for (const industry of ["food", "cafe", "fitness"] as const)
      for (const look of INDUSTRY_LOOK_REFS[industry] ?? []) {
        const src = lookImage(look, industry);
        if (!src || !cleanSample(src)) continue;
        const sit = POSTER_SITUATION[`${industry}/${look}`];
        expect(sit, `${industry}/${look}`).toBeTruthy();
        expect(situationById(sit)?.industry, `${industry}/${look}`).toBe(industry);
      }
  });
  it("칭찬 줄 · 문장이 든 견본은 갤러리에 없음", () => {
    for (const c of GALLERY) expect(cleanSample(c.src), c.src).toBe(true);
    expect(GALLERY.some((c) => c.src === "/create/looks/food/sticker.webp")).toBe(false);
  });
  it("카드 쓰임 제목 = 상황 · 업종 (기법 이름 없음), 웹배너는 이벤트 이름", () => {
    expect(cardTitle({ situation: "food-lunch", industry: "food" })).toBe(
      "점심 특선·세트 · 음식점",
    );
    expect(cardTitle({ situation: "fitness-membership", industry: "fitness" })).toBe(
      "회원권 할인 · 헬스",
    );
    expect(cardTitle({ situation: "web-coupon" })).toBe("쿠폰");
  });
});

describe("갈래 탭", () => {
  it("가게 = 추천 · 포스터 · 전단지 · 웹배너 · 인스타 피드, 개인 = 추천 · 웹배너 · 인스타 피드, 내 디자인은 있을 때 맨 앞, 잠긴 상품은 뺌", () => {
    const open = () => false;
    expect(galleryTabs({ personal: false, mine: false, locked: open })).toEqual([
      "rec",
      "a2",
      "a4",
      "web",
      "sns",
    ]);
    expect(galleryTabs({ personal: true, mine: true, locked: open })).toEqual([
      "mine",
      "rec",
      "web",
      "sns",
    ]);
    expect(galleryTabs({ personal: false, mine: false, locked: (g) => g === "web" })).not.toContain(
      "web",
    );
  });
});

describe("탭 안 카드", () => {
  it("업종을 골랐으면 그 업종 견본만, 안 골랐으면 열린 업종 모두", () => {
    const cafe = tabCards("a2", ctx({ industry: "cafe" })).cards;
    expect(cafe.length).toBeGreaterThan(5);
    expect(cafe.every((c) => c.industry === "cafe")).toBe(true);
    const all = tabCards("a2", ctx()).cards;
    expect(new Set(all.map((c) => c.industry))).toEqual(
      new Set(["food", "cafe", "fitness", "skin", "clinic"]),
    );
    // 업종 디자인(한상 다크 · 정보 패널 …)도 그 견본 업종으로 걸러 빠지지 않음
    expect(all.length).toBe(GALLERY.filter((c) => c.goods === "a2").length);
  });
  it("같은 홍보 견본이 먼저 · 추천은 6장까지", () => {
    const rec = tabCards("rec", ctx({ industry: "food", situation: "food-new" })).cards;
    expect(rec.length).toBeLessThanOrEqual(6);
    expect(rec[0].situation).toBe("food-new");
  });
  it("견본이 없는 디자인은 짜임 그림으로 (견본 있는 디자인은 빠짐) — 웹배너는 아직 짜임 그림만", () => {
    const { cards, sketches } = tabCards("a2", ctx({ industry: "food" }));
    for (const c of cards) expect(sketches).not.toContain(c.look);
    // 웹배너 견본 11장 (30b8ca4 의 5장 중 가운데 제목은 손맛 그림으로 + P-028 F 새 틀 6장 f3e41b0): 새 틀이 앞, 글 + 상품 한쪽은 짜임 그림
    const web = tabCards("web", ctx({ size: "web" }));
    // P-032 ①: 3D 혜택 물건 견본 4장을 빼고 P-030 실사 7장 (양쪽 글 + 가운데 상품 2장은 맨 뒤, "세럼"을 지어 넣은 B3 는 뺌) — 모든 틀에 견본이 있어 짜임 그림 없음
    expect(web.cards).toHaveLength(14);
    expect(web.cards[0].look).toBe("wbmotif");
    expect(web.cards.at(-1)?.look).toBe("wbbridge");
    for (const old of [
      "sale-wbcenter",
      "sale-wbcenter-craft",
      "coupon-wbsplit",
      "point-wbcenter",
      "coupon-wbcenter-21x9",
    ])
      expect(web.cards.some((c) => c.src === `/create/web/${old}.webp`)).toBe(false);
    expect(web.sketches).toEqual([]);
  });
  it("개인 탭은 업종 견본 없이 온라인 판매자 견본(업종 없음)만 — 쓰임 제목 = 이벤트 이름 (P-028 A · E)", () => {
    const r = tabCards("sns", ctx({ size: "sns", personal: true }));
    // 머그컵 1+1 은 뺌 (2026-12-01 대표 "이런거 다빼자")
    expect(r.cards.length).toBe(3);
    expect(r.cards.every((c) => !c.industry)).toBe(true);
    expect(r.cards.map(cardTitle)).toEqual(["할인 · 기획전", "신상품 · 입고", "출석 이벤트"]);
    expect(tabCards("a2", ctx({ size: "a2", personal: true })).cards).toEqual([]);
    // 업종을 고른 가게 탭에는 안 보임
    expect(
      tabCards("sns", ctx({ size: "sns", industry: "food" })).cards.some((c) => !c.industry),
    ).toBe(false);
  });
});

describe("웹배너 견본 · 올릴 곳", () => {
  it("21:9 로 그리는 곳이면 21:9 견본만, 16:9 곳이면 16:9 견본만, 안 골랐으면 모두 (16:9 먼저)", () => {
    // 배달앱 16:7 견본은 21:9 로 그린 쪽
    expect(
      tabCards("web", ctx({ size: "web", webDraw: "21:9" })).cards.every(
        (c) => c.ratio === "21:9" || c.ratio === "16:7",
      ),
    ).toBe(true);
    expect(
      tabCards("web", ctx({ size: "web", webDraw: "21:9" })).cards.some(
        (c) => c.look === "wbdeliver",
      ),
    ).toBe(true);
    expect(tabCards("web", ctx({ size: "web", webDraw: "16:9" })).cards.some((c) => c.ratio)).toBe(
      false,
    );
    expect(tabCards("web", ctx({ size: "web" })).cards[0].ratio).toBeUndefined();
  });
  it("개인 탭에도 웹배너 견본이 보이고, 이벤트 제안은 웹배너 카드에서 (이벤트가 비었을 때)", () => {
    expect(tabCards("web", ctx({ size: "web", personal: true })).cards).toHaveLength(14);
    // 업종을 고른 가게 탭에서 포스터를 만들다 웹배너 탭을 열어도 견본이 보인다 (웹배너 견본은 업종이 없음 — P-032 ① 로컬 확인에서 짜임 그림만 보였음)
    expect(tabCards("web", ctx({ size: "a2", industry: "cafe" })).cards).toHaveLength(14);
    const card = GALLERY.find((c) => c.goods === "web" && c.situation === "web-coupon")!;
    expect(cardTitle(card)).toBe("쿠폰");
    expect(suggestionFor(card, { industry: "", situation: "", personal: true })).toEqual({
      situation: "web-coupon",
    });
    expect(
      suggestionFor(card, { industry: "", situation: "web-sale", personal: false }),
    ).toBeNull();
  });
});

describe("이 홍보로 만들까요?", () => {
  const card = GALLERY.find((c) => c.situation === "food-lunch" && c.goods === "a2")!;
  it("업종이 비었거나 같은 업종에 홍보가 비었을 때만 묻는다", () => {
    expect(suggestionFor(card, { industry: "", situation: "", personal: false })).toEqual({
      industry: "food",
      situation: "food-lunch",
    });
    expect(suggestionFor(card, { industry: "food", situation: "", personal: false })).toEqual({
      industry: "food",
      situation: "food-lunch",
    });
    expect(
      suggestionFor(card, { industry: "food", situation: "food-new", personal: false }),
    ).toBeNull();
    expect(suggestionFor(card, { industry: "cafe", situation: "", personal: false })).toBeNull();
    expect(suggestionFor(card, { industry: "", situation: "", personal: true })).toBeNull();
  });
  it("인스타 피드 온라인 견본은 이벤트를 제안하지 않음 (피드 주문에 웹배너 이벤트가 붙지 않게)", () => {
    const online = GALLERY.find((c) => c.situation === "web-sale" && c.goods === "sns")!;
    expect(suggestionFor(online, { industry: "", situation: "", personal: false })).toBeNull();
  });
});
