import { describe, expect, it } from "vitest";
import { checkSlugRules, isRealDate, normalizePhoneInput, normalizeUrlInput } from "./fields";
import {
  basicSectionSchema,
  bookingSectionSchema,
  copySectionSchema,
  createShopSchema,
  eventsSectionSchema,
  fieldErrorsOf,
  memoSectionSchema,
  menusSectionSchema,
  photosSectionSchema,
  sectionRequestSchema,
  setSlugSchema,
} from "./schemas";
import { cleanText } from "./sanitize";

const basic = {
  name: "예시 피부관리실",
  tagline: "",
  category: "피부관리실",
  intro: "소개",
  strengths: ["원장 1인 관리"],
  address: "",
  region: { city: "서울", district: "성동구", neighborhood: "성수동", station: "성수역", stationExit: "3번 출구", landmark: "", searchNames: ["서울숲"] },
  phone: "02-000-0000",
  hours: { text: "평일 10:00~21:00", summary: "평일 저녁까지 운영" },
  parking: "",
};

const booking = {
  booking: { channel: "naverBooking", url: "https://naver.me/abc", phone: "" },
  instagram: { handle: "", url: "" },
};

describe("cleanText", () => {
  it("제어 문자·보이지 않는 글자·방향 바꾸는 글자를 지운다", () => {
    expect(cleanText("가\u0000나\u0007다​라‮마")).toBe("가나다라마");
  });
  it("한 줄 칸은 줄바꿈을 공백으로, 여러 줄 칸은 빈 줄을 2개까지", () => {
    expect(cleanText(" 가\n\n나 ")).toBe("가 나");
    expect(cleanText("가\r\n\n\n\n나", { multiline: true })).toBe("가\n\n나");
  });
  it("짝이 안 맞는 서로게이트를 지우고 이모지는 남긴다", () => {
    expect(cleanText("a\uD800b😀")).toBe("ab😀");
  });
});

describe("basicSectionSchema", () => {
  it("맞는 값은 통과하고 글을 정리한다", () => {
    const parsed = basicSectionSchema.parse({ ...basic, name: "  예시\u0000 피부관리실 " });
    expect(parsed.name).toBe("예시 피부관리실");
  });
  it("가게 이름이 비면 칸별 오류를 한국어로 알려 준다", () => {
    const result = basicSectionSchema.safeParse({ ...basic, name: "   " });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrorsOf(result.error)).toEqual({ name: "가게 이름을 적어 주세요." });
  });
  it("소개가 너무 길면 거절한다", () => {
    const result = basicSectionSchema.safeParse({ ...basic, intro: "가".repeat(601) });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrorsOf(result.error).intro).toBe("가게 소개는 600자 이하로 적어 주세요.");
  });
  it("영업시간 요약에 숫자가 있으면 거절한다", () => {
    const result = basicSectionSchema.safeParse({ ...basic, hours: { text: "", summary: "10시부터" } });
    expect(result.success).toBe(false);
  });
  it("전화번호 형식을 확인한다", () => {
    expect(basicSectionSchema.safeParse({ ...basic, phone: "010 1234 5678" }).success).toBe(true);
    expect(basicSectionSchema.parse({ ...basic, phone: "(02) 123-4567" }).phone).toBe("02-123-4567");
    expect(basicSectionSchema.safeParse({ ...basic, phone: "전화 주세요" }).success).toBe(false);
    expect(basicSectionSchema.safeParse({ ...basic, phone: "1234" }).success).toBe(false);
  });
  it("장점 목록: 빈 칸은 빼고 같은 말은 하나만, 6개까지", () => {
    expect(basicSectionSchema.parse({ ...basic, strengths: ["상담", " ", "상담 "] }).strengths).toEqual(["상담"]);
    expect(basicSectionSchema.safeParse({ ...basic, strengths: ["1", "2", "3", "4", "5", "6", "7"] }).success).toBe(false);
  });
  it("모르는 키(plan, ownerUid, slug, status)는 버린다", () => {
    const parsed = basicSectionSchema.parse({ ...basic, plan: "premium", ownerUid: "x", slug: "evil", status: "published" });
    expect(parsed).not.toHaveProperty("plan");
    expect(parsed).not.toHaveProperty("ownerUid");
    expect(parsed).not.toHaveProperty("slug");
    expect(parsed).not.toHaveProperty("status");
  });
});

describe("menusSectionSchema", () => {
  const menu = { name: "수분 관리", description: "", isSignature: true, price: 70000, durationMin: 60 };
  it("가격·시간은 정수, 범위 안", () => {
    expect(menusSectionSchema.safeParse({ menus: [menu] }).success).toBe(true);
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, price: null, durationMin: null }] }).success).toBe(true);
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, price: 1.5 }] }).success).toBe(false);
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, price: -1 }] }).success).toBe(false);
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, price: 100_000_000 }] }).success).toBe(false);
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, durationMin: 0 }] }).success).toBe(false);
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, durationMin: 601 }] }).success).toBe(false);
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, price: "70000" }] }).success).toBe(false);
  });
  it("메뉴 이름이 비면 그 칸 오류", () => {
    const result = menusSectionSchema.safeParse({ menus: [menu, { ...menu, name: "" }] });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrorsOf(result.error)["menus.1.name"]).toBe("메뉴 이름을 적어 주세요.");
  });
  it("id 에는 점(.) 같은 기호를 받지 않는다 (글 칸 id 에 들어가므로)", () => {
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, id: "m.1" }] }).success).toBe(false);
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, id: "m_1" }] }).success).toBe(true);
  });
  it("같은 id 가 두 번이면 거절", () => {
    expect(menusSectionSchema.safeParse({ menus: [{ ...menu, id: "m1" }, { ...menu, id: "m1" }] }).success).toBe(false);
  });
  it("50개까지", () => {
    expect(menusSectionSchema.safeParse({ menus: Array.from({ length: 51 }, () => menu) }).success).toBe(false);
  });
});

describe("eventsSectionSchema", () => {
  const event = { title: "첫 방문 이벤트", benefitText: "20% 할인", conditions: "1인 1회", target: "첫 방문", startDate: "2026-10-01", endDate: "2026-10-31", active: true };
  it("빈 날짜는 null", () => {
    const parsed = eventsSectionSchema.parse({ events: [{ ...event, startDate: "", endDate: null }] });
    expect(parsed.events[0].startDate).toBeNull();
    expect(parsed.events[0].endDate).toBeNull();
  });
  it("없는 날짜, 시작보다 이른 종료일은 거절", () => {
    expect(eventsSectionSchema.safeParse({ events: [{ ...event, startDate: "2026-02-30" }] }).success).toBe(false);
    const result = eventsSectionSchema.safeParse({ events: [{ ...event, startDate: "2026-10-31", endDate: "2026-10-01" }] });
    expect(result.success).toBe(false);
    if (!result.success) expect(Object.keys(fieldErrorsOf(result.error))).toEqual(["events.0.endDate"]);
  });
});

describe("photosSectionSchema", () => {
  it("대표 사진은 한 장만", () => {
    const photos = [
      { id: "p1", kind: "interior", role: "hero", note: "" },
      { id: "p2", kind: "care", role: "hero", note: "" },
    ];
    expect(photosSectionSchema.safeParse({ photos }).success).toBe(false);
    expect(photosSectionSchema.safeParse({ photos: [photos[0], { ...photos[1], role: "space" }] }).success).toBe(true);
  });
  it("모르는 사진 종류는 거절", () => {
    expect(photosSectionSchema.safeParse({ photos: [{ id: "p1", kind: "selfie", note: "" }] }).success).toBe(false);
  });
});

describe("bookingSectionSchema", () => {
  it("https 주소만 받고, 주소 앞 https:// 는 붙여 준다", () => {
    expect(bookingSectionSchema.parse(booking).booking.url).toBe("https://naver.me/abc");
    expect(bookingSectionSchema.parse({ ...booking, booking: { ...booking.booking, url: "naver.me/abc" } }).booking.url).toBe("https://naver.me/abc");
    expect(bookingSectionSchema.parse({ ...booking, booking: { ...booking.booking, url: "http://naver.me/abc" } }).booking.url).toBe("https://naver.me/abc");
  });
  it("javascript:, data:, 아이디가 든 주소는 거절", () => {
    for (const url of ["javascript:alert(1)", "data:text/html,hi", "https://user:pw@naver.me/x", "https://localhost/x", "https://naver .me"]) {
      expect(bookingSectionSchema.safeParse({ ...booking, booking: { ...booking.booking, url } }).success, url).toBe(false);
    }
  });
  it("네이버 예약·카카오톡·홈페이지는 주소가 필요하다", () => {
    const result = bookingSectionSchema.safeParse({ ...booking, booking: { channel: "kakaoChannel", url: "", phone: "" } });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrorsOf(result.error)["booking.url"]).toBeTruthy();
    expect(bookingSectionSchema.safeParse({ ...booking, booking: { channel: "phone", url: "", phone: "" } }).success).toBe(true);
  });
  it("인스타그램: 아이디만 적으면 주소를, 주소만 적으면 아이디를 채운다", () => {
    expect(bookingSectionSchema.parse({ ...booking, instagram: { handle: "@Yeppeo.Skin", url: "" } }).instagram).toEqual({
      handle: "yeppeo.skin",
      url: "https://www.instagram.com/yeppeo.skin/",
    });
    expect(bookingSectionSchema.parse({ ...booking, instagram: { handle: "", url: "instagram.com/abc_1" } }).instagram).toEqual({
      handle: "abc_1",
      url: "https://instagram.com/abc_1",
    });
  });
  it("인스타그램 주소는 instagram.com 만", () => {
    expect(bookingSectionSchema.safeParse({ ...booking, instagram: { handle: "", url: "https://evil.example/abc" } }).success).toBe(false);
    expect(bookingSectionSchema.safeParse({ ...booking, instagram: { handle: "a b", url: "" } }).success).toBe(false);
  });
});

describe("copySectionSchema / memoSectionSchema", () => {
  it("쓰지 않을 말은 대소문자·띄어쓰기를 무시하고 중복을 뺀다", () => {
    const parsed = copySectionSchema.parse({
      mood: "차분한",
      avoidWords: ["저렴", "저 렴", "싸게", ""],
      firstVisitFacts: { membershipPolicy: "", careBy: "", afterCare: "", amenities: "", menWelcome: "" },
    });
    expect(parsed.avoidWords).toEqual(["저렴", "싸게"]);
  });
  it("메모는 2000자까지", () => {
    expect(memoSectionSchema.safeParse({ ownerMemo: "가".repeat(2000) }).success).toBe(true);
    expect(memoSectionSchema.safeParse({ ownerMemo: "가".repeat(2001) }).success).toBe(false);
  });
});

describe("sectionRequestSchema", () => {
  it("모르는 구역, 이상한 가게 id 는 거절", () => {
    expect(sectionRequestSchema.safeParse({ shopId: "s1", section: "plan", data: {} }).success).toBe(false);
    expect(sectionRequestSchema.safeParse({ shopId: "../x", section: "basic", data: {} }).success).toBe(false);
    expect(sectionRequestSchema.safeParse({ shopId: "s_1", section: "basic", data: {} }).success).toBe(true);
  });
});

describe("가게 주소(slug)", () => {
  it("규칙: 영어 소문자·숫자·하이픈 3~40자, 예약어·관리 화면처럼 보이는 말 금지", () => {
    expect(checkSlugRules("example-skin").ok).toBe(true);
    expect(checkSlugRules("ab").ok).toBe(false);
    expect(checkSlugRules("a".repeat(41)).ok).toBe(false);
    expect(checkSlugRules("Skin").ok).toBe(false);
    expect(checkSlugRules("skin_care").ok).toBe(false);
    expect(checkSlugRules("-skin").ok).toBe(false);
    expect(checkSlugRules("admin").ok).toBe(false);
    expect(checkSlugRules("dashboard").ok).toBe(false);
    expect(checkSlugRules("naver").ok).toBe(false);
    expect(checkSlugRules("my-admin-page").ok).toBe(false);
    expect(checkSlugRules("naver-login").ok).toBe(false);
  });
  it("입력의 앞뒤 공백·대문자는 정리해서 검사한다", () => {
    expect(setSlugSchema.parse({ shopId: "s1", slug: " Example-Skin " }).slug).toBe("example-skin");
    expect(setSlugSchema.safeParse({ shopId: "s1", slug: "예시" }).success).toBe(false);
  });
  it("가게 만들기에는 이름·업종·주소가 필요하다", () => {
    const ok = createShopSchema.safeParse({ name: "가게", category: "피부관리실", region: { city: "", district: "", neighborhood: "" }, slug: "my-shop" });
    expect(ok.success).toBe(true);
    const bad = createShopSchema.safeParse({ name: "", category: "피부관리실", region: { city: "", district: "", neighborhood: "" }, slug: "x" });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(Object.keys(fieldErrorsOf(bad.error)).sort()).toEqual(["name", "slug"]);
  });
});

describe("작은 도우미", () => {
  it("normalizeUrlInput", () => {
    expect(normalizeUrlInput("  naver.me/x ")).toBe("https://naver.me/x");
    expect(normalizeUrlInput("javascript:alert(1)")).toBe("javascript:alert(1)");
    expect(normalizeUrlInput("")).toBe("");
  });
  it("normalizePhoneInput", () => {
    expect(normalizePhoneInput("０１０－１２３４－５６７８")).toBe("010-1234-5678");
    expect(normalizePhoneInput("02.123.4567")).toBe("02-123-4567");
  });
  it("isRealDate", () => {
    expect(isRealDate("2026-10-16")).toBe(true);
    expect(isRealDate("2026-13-01")).toBe(false);
    expect(isRealDate("2026-02-29")).toBe(false);
    expect(isRealDate("2028-02-29")).toBe(true);
  });
});
