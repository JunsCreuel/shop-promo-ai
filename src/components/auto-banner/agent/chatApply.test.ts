import { describe, expect, it } from "vitest";
import { EMPTY_BRIEF } from "../brief";
import { EMPTY_SHOP } from "../options";
import {
  contactOf,
  contactRow,
  contentBubble,
  factsOf,
  freshStart,
  goodsAfterPick,
  planUnderstood,
  requestBody,
  requestLine,
  storyParts,
  type UnderstandCtx,
} from "./chatApply";
import { lookTexts } from "../fullEngine";
import { chatTurns, currentTurn, type ChatState } from "./chatFlow";
import { carryFrom, mergeCarry } from "./carryOver";
import { formFor, situationById } from "../situations";

const open = () => null;
/** 2026-12-04 카드뉴스에서 넘어온 이야기 (업종을 고른 뒤 홍보 · 알릴 내용을 또 묻지 않게) */
describe("정보 이야기 → 정보 안내", () => {
  const text = "겨울 니트 세탁법: 찬물에 손세탁, 눌러서 물기 빼기, 뉘여서 말리기 포스터 만들어 줘";
  it("글 AI 가 홍보를 못 골라도 정보 안내 + 알릴 줄", () => {
    const p = planUnderstood(
      { goods: "a2" },
      text,
      ctx({ brief: { industry: "cafe", situation: "", extra: {} } }),
    );
    expect(p.brief).toMatchObject({
      situation: "cafe-tip",
      extra: { tips: "찬물에 손세탁\n눌러서 물기 빼기\n뉘여서 말리기" },
    });
    expect(requestLine(text, "", "cafe-tip")).toBe("겨울 니트 세탁법");
  });
  it("다른 홍보는 글 AI 가 고른 것만", () => {
    expect(
      planUnderstood(
        {},
        "딸기 케이크 할인 포스터 만들어 줘",
        ctx({ brief: { industry: "cafe", situation: "", extra: {} } }),
      ).brief.situation,
    ).toBeUndefined();
  });
  it("나눌 곳이 없으면 제목만, 가격 · 시간은 나누지 않는다", () => {
    expect(storyParts("원두 보관법")).toEqual({ head: "원두 보관법", tips: "" });
    expect(storyParts("이용 안내: 10:30 오픈, 음료 9,000원부터").tips).toBe(
      "10:30 오픈\n음료 9,000원부터",
    );
  });
});
const ctx = (o: Partial<UnderstandCtx> = {}): UnderstandCtx => ({
  brief: { industry: "", situation: "", extra: {} },
  shop: { menus: [{ name: "", price: "" }], benefit: "", period: "" },
  size: "a2",
  sizeLock: open,
  goodsTouched: false,
  carried: {},
  ...o,
});

/** P-029 A — 2026-12-01 손님 시험 10가지에서 찾은 만들기 문답 결함 */
describe("P-029 A 1: 새로 만들기 · 글에서 읽은 업종", () => {
  it("새로 만들기는 업종 · 가게 이름 · 적은 값을 비운다 (가게 이름은 마이페이지 이름으로 돌아가 다시 확인받음)", () => {
    const b = {
      ...EMPTY_BRIEF,
      industry: "cafe" as const,
      situation: "cafe-new",
      content: "딸기 라떼",
      address: "강남구 1",
    };
    const s = {
      ...EMPTY_SHOP,
      name: "지난번 카페",
      phone: "02-1",
      menus: [{ name: "딸기 라떼", price: "6000" }],
      benefit: "1+1",
    };
    const f = freshStart(b, s, "온기 국밥");
    expect(f.brief).toEqual({ ...EMPTY_BRIEF, address: "강남구 1" });
    expect(f.shop).toEqual({ ...EMPTY_SHOP, name: "온기 국밥", phone: "02-1" });
    expect(freshStart(b, s, "").shop.name).toBe("");
  });

  it("글에서 읽은 업종이 지금 업종을 이긴다 (지난 업종의 홍보는 비우고 새 업종 홍보로)", () => {
    const p = planUnderstood(
      { industry: "fitness", situation: "fitness-pt" },
      "PT 10회 등록하면 2회 더",
      ctx({ brief: { industry: "cafe", situation: "cafe-new", extra: {} } }),
    );
    expect(p.brief).toMatchObject({ industry: "fitness", situation: "fitness-pt" });
  });
});

describe("P-029 A 3: 웹배너 부탁 글", () => {
  it("부탁 글은 넣을 글이 아니지만 말풍선에 그대로 남도록 web 부탁으로 돌려준다 · 올릴 곳과 이벤트는 글 낱말로", () => {
    const p = planUnderstood(
      { goods: "web" },
      "배민 가게 배너로 쿠폰 이벤트 웹배너 만들어 줘",
      ctx(),
    );
    expect(p.request).toBe("web");
    expect(p.brief.content).toBe("");
    expect(p.brief.extra?.webPlace).toBe("delivery");
    expect(p.brief.situation).toBe("web-coupon");
  });

  it("'직접 쓸게요'로 손님이 쓴 글은 부탁 글로 보지 않는다", () => {
    const p = planUnderstood({ goods: "a2" }, "12월 8일 오픈 포스터", ctx({ ownWords: true }));
    expect(p.request).toBeNull();
    expect(p.brief.content).toBeUndefined();
  });
});

describe("P-029 A 4: 중간에 고친 값이 글에", () => {
  it("홍보를 모를 때 글 AI 가 읽은 날짜를 기간 칸에 넣지 않고, 홍보를 고르면 그 날짜 칸에 채워 글과 묶는다", () => {
    const text = "다음 주 월요일 오픈해요";
    const p = planUnderstood(
      { date: "다음 주 월요일" },
      text,
      ctx({ brief: { industry: "food", situation: "", extra: {} } }),
    );
    expect(p.shop.period).toBeUndefined();
    expect(p.merged).toBeNull();
    // 홍보(오픈)를 고르면: 규칙 값 + 글 AI 가 들은 값
    const c = { ...carryFrom("food-open", text), ...p.heard };
    const m = mergeCarry(
      c,
      {},
      { menus: [], benefit: "", period: "" },
      {},
      formFor(situationById("food-open"), "food"),
    );
    expect(m.extra?.openDate).toBe("다음 주 월요일");
    expect(m.filled).toContain("date");
  });

  it("글 AI 가 날짜를 상황 칸(extra)으로만 줘도 날짜로 묶는다", () => {
    const text = "다음 주 월요일 오픈해요";
    const p = planUnderstood(
      { situation: "food-open", industry: "food", extra: { openDate: "다음 주 월요일" } },
      text,
      ctx(),
    );
    expect(p.merged?.filled).toContain("date");
    expect(p.carry.date).toBe("다음 주 월요일");
  });
});

describe("P-029 A 5: 상품이 말없이 바뀌지 않게", () => {
  it("글 AI 가 홍보를 골라 추천 상품으로 바꾸면 무엇에서 무엇으로 바꿨는지 돌려준다 (화면에 보이게)", () => {
    const p = planUnderstood(
      { industry: "food", situation: "food-open" },
      "12월 8일 오픈해요",
      ctx(),
    );
    expect(p.size).toBe("a4");
    expect(p.goodsSwap).toEqual({ from: "a2", to: "a4" });
  });
  it("글에 상품을 말했거나 손님이 고른 상품이면 바꾸지 않는다", () => {
    expect(
      planUnderstood(
        { industry: "food", situation: "food-open", goods: "a2" },
        "오픈 포스터",
        ctx(),
      ).goodsSwap,
    ).toBeUndefined();
    expect(
      planUnderstood(
        { industry: "food", situation: "food-open" },
        "오픈",
        ctx({ goodsTouched: true }),
      ).size,
    ).toBeUndefined();
  });
  it("홍보 칩을 고를 때도: 손님이 고른 상품이면 그대로, 추천으로 바꿀 때만 새 상품", () => {
    expect(goodsAfterPick(undefined, "food-open", "a2", false, open)).toBe("a4");
    expect(goodsAfterPick(undefined, "food-open", "a4", false, open)).toBeNull();
    expect(goodsAfterPick(undefined, "food-open", "a2", true, open)).toBeNull();
    // 앞 홍보의 추천과 지금 상품이 다르면 손님이 고른 것
    expect(goodsAfterPick("food-new", "food-open", "sns", false, open)).toBeNull();
    // 잠긴 상품이면 포스터
    expect(
      goodsAfterPick(undefined, "food-open", "sns", false, (id) =>
        id === "a4" ? "유료 전용" : null,
      ),
    ).toBe("a2");
  });
});

describe("P-029 A 후속 (2026-12-01 운영 시험)", () => {
  it("'알아서' 틀로 넣을 글을 채워도 첫 말풍선은 손님이 처음 쓴 글", () => {
    const req = "힘난짐 헬스장 12월 신규 등록하면 PT 2회 무료 포스터 만들어 주세요";
    expect(
      contentBubble({ content: "3개월 회원권", skipped: false, autoOn: false, firstWords: req }),
    ).toBe(req);
    expect(contentBubble({ content: "", skipped: true, autoOn: true, request: req })).toBe(req);
    expect(
      contentBubble({ content: "", skipped: true, autoOn: false, webAsk: "배민 배너 만들어 줘" }),
    ).toBe("배민 배너 만들어 줘");
    expect(contentBubble({ content: "", skipped: true, autoOn: false })).toBe("해당 없음");
    expect(contentBubble({ content: "신메뉴 오뎅탕", skipped: false, autoOn: false })).toBe(
      "신메뉴 오뎅탕",
    );
  });

  it("웹배너 글에 음식 이름이 있으면 파는 상품에 미리 채우고 확인만 받는다", () => {
    const p = planUnderstood(
      { goods: "web", shopName: "엄마떡볶이", benefit: "3,000원 쿠폰" },
      "배민에 올릴 배너 만들어 주세요. 엄마떡볶이 처음 주문 3,000원 쿠폰",
      ctx(),
    );
    expect(p.brief.extra?.webItem).toBe("떡볶이");
    expect(p.itemGuess).toBe("떡볶이");
    // 글 AI 가 상품 이름을 읽었으면 그것 (확인 없이)
    const q = planUnderstood(
      { goods: "web", menuName: "로제 떡볶이" },
      "로제 떡볶이 쿠폰 배너 만들어 줘",
      ctx(),
    );
    expect(q.brief.extra?.webItem).toBe("로제 떡볶이");
    expect(q.itemGuess).toBeUndefined();
  });
});

describe("부탁 글 + 그 밖의 홍보 (P-029 A 후속 2, 2026-12-01 운영 시험: 대화가 빈 첫 화면으로 돌아감)", () => {
  const req = "힘난짐 헬스장 12월 신규 등록하면 PT 2회 무료 포스터 만들어 주세요";
  it("넣을 글 = 손님 글에서 부탁 말과 가게 이름만 뺀 것 (지어 넣지 않음)", () => {
    expect(requestBody(req, "힘난짐 헬스장")).toBe("12월 신규 등록하면 PT 2회 무료");
    expect(requestBody("배민 쿠폰 배너 만들어 줘", "")).toBe("배민 쿠폰");
    expect(requestBody("겨울 한정 굴국밥 11,000원", "")).toBe("겨울 한정 굴국밥 11,000원");
    // 앞에 붙인 업종 낱말은 뺀다 (카페는 이름일 때가 많아 그대로)
    expect(requestBody("에스테틱 등 관리 60분 70,000원 포스터 만들어 줘", "")).toBe(
      "등 관리 60분 70,000원",
    );
    expect(requestBody("카페 온도 말차라떼 포스터 만들어 줘", "")).toBe("카페 온도 말차라떼");
    // 쓰임새 말만 있는 부탁은 넣을 글이 없다 (2026-12-07 대표 시험: 포스터 문구가 "에스테틱에 사용할")
    expect(requestBody("에스테틱에 사용할 포스터 만들어줘", "")).toBe("");
    expect(requestBody("우리 가게에서 쓸 포스터 만들어 줘", "")).toBe("");
    expect(requestBody("카페 홍보용 포스터 만들어 줘", "")).toBe("");
    expect(requestBody("크리스마스에 사용할 포스터 만들어 줘", "")).toBe("크리스마스");
    expect(requestBody("연말 이벤트용 포스터 만들어 줘", "")).toBe("연말 이벤트");
    // "알아서 해 줘"류는 넣을 글이 없음 (대화 안에서 알릴 내용을 물음)
    expect(requestBody("모르겠어 그냥 알아서 해줘", "")).toBe("");
  });
  it("그 밖의 홍보를 고르면 첫 화면이 아니라 다음 차례로", () => {
    const s: ChatState = {
      personal: false,
      brief: {
        industry: "fitness",
        situation: "",
        content: requestBody(req, "힘난짐 헬스장"),
        extra: {},
      },
      name: "힘난짐 헬스장",
      photoCount: 0,
      skipped: new Set(["situation"]),
    };
    expect(currentTurn(chatTurns(s), s, null).id).toBe("confirm");
  });
  it("홍보가 정해지면(그 밖의 홍보 포함) 들은 혜택을 혜택 칸에", () => {
    const m = mergeCarry(
      { benefit: "PT 2회 무료" },
      {},
      { menus: [], benefit: "", period: "" },
      {},
      formFor(undefined, "fitness"),
    );
    expect(m.shop.benefit).toBe("PT 2회 무료");
  });
});

/** P-029 C (2026-12-01 손님 시험 헬스 전단지 4lM045LCgVuoSW0QDtk9: 마이페이지 전화·주소가 카드에 안 보인 채 그림에 들어감) */
describe("전화 · 주소는 카드에 보이는 값만 (P-029 C)", () => {
  it("카드 줄은 보낼 전화 · 주소를 그대로 보여 준다", () => {
    const c = contactOf({ phone: " 02-123-4567 " }, { address: "강남구 테헤란로 12" });
    expect(c).toEqual({ phone: "02-123-4567", address: "강남구 테헤란로 12" });
    expect(contactRow(c)).toBe("02-123-4567 · 강남구 테헤란로 12");
  });
  it("카드에서 지우면 그림 글에서 빠진다 (글 AI 가 채운 값도 쓰지 않음 — 카드 값만)", () => {
    const c = contactOf({ phone: "" }, { address: "" });
    expect(c).toBeNull();
    expect(contactRow(c)).toBe("");
    const d = {
      label: "",
      headline: "PT 2회 무료",
      points: "",
      price: "",
      was: "",
      shop: "힘난짐",
    };
    expect(lookTexts("promoband", d, [], c)).not.toContain("02-123-4567");
    expect(
      lookTexts("promoband", d, [], contactOf({ phone: "" }, { address: "강남구 1" })),
    ).toContain("강남구 1");
  });
});

describe("가격 인하 부탁 글 (P-029 A 후속 3)", () => {
  const text = "온기 국밥 순대국밥 9,000원에서 8,000원으로 내렸어요 포스터";
  it("넣을 글 = 부탁 말 · 가게 이름 · 끝의 만들 것 낱말만 뺀 손님 글", () => {
    expect(requestBody(text, "온기 국밥")).toBe("순대국밥 9,000원에서 8,000원으로 내렸어요");
  });
  it("알아들은 사실: 메뉴 가격 = 내린 가격, 혜택 = 정가 → 판매가 (포스터 글 정리가 정가 줄 긋기로)", () => {
    const p = planUnderstood(
      {
        industry: "food",
        situation: "food-sale",
        menuName: "순대국밥",
        price: "9000",
        shopName: "온기 국밥",
      },
      text,
      ctx(),
    );
    expect(p.request).toBe("auto");
    expect(p.facts).toMatchObject({
      menuName: "순대국밥",
      price: "8000",
      benefit: "9,000원 → 8,000원",
    });
  });
});

describe("factsOf 기존가 + 할인율 (2026-12-07 에스테틱 시험)", () => {
  it("혜택에 할인율과 정가 → 판매가를 같이 둔다", () => {
    const f = factsOf(
      { benefit: "50% 할인" } as Parameters<typeof factsOf>[0],
      "에스테틱 두피관리 할인 안내. 기존가 13만원, 연말 할인 이벤트로 50% 할인해 65,000원 포스터 만들어 줘",
    );
    expect(f.price).toBe("65000");
    expect(f.was).toBe("130000");
    expect(f.benefit).toBe("50% 할인 · 130,000원 → 65,000원");
  });
  it("혜택 글이 정가만 다시 말하면 금액 쌍 줄 하나만 (2026-12-08 대표: 정가 두 번)", () => {
    const t = "얼굴 관리 정가 8만원에서 64,000원으로 할인 포스터 만들어 줘";
    const of = (benefit: string) =>
      factsOf({ benefit } as Parameters<typeof factsOf>[0], t).benefit;
    expect(of("정가 80,000원")).toBe("80,000원 → 64,000원");
    expect(of("정가 8만원")).toBe("80,000원 → 64,000원");
    expect(of("정가 80,000원 → 할인가 64,000원")).toBe("80,000원 → 64,000원");
    // 다른 내용이 있으면 그대로 둘 다
    expect(of("정가 80,000원 · 첫 방문 20% 할인")).toBe(
      "정가 80,000원 · 첫 방문 20% 할인 · 80,000원 → 64,000원",
    );
    expect(of("정가 90,000원")).toBe("정가 90,000원 · 80,000원 → 64,000원");
  });
});
