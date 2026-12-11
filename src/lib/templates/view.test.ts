import { describe, expect, it } from "vitest";
import { contrastRatio, ensureContrast, readableTextOn } from "./colors";
import { bookingCta, ctaLabelFitsChannel, instagramProfile, safeHttpsUrl, telHref } from "./links";
import { designIdFor, resolveTemplateColors } from "./registry";
import { adopted, fullSlots, makeLanding, makeShop, TEST_TODAY } from "./testFixtures";
import { cleanSingleLine, graphemeLength, isNeedsCheck } from "./text";
import { buildLandingView } from "./view";

const photo = (id: string, url: string, role: "hero" | "space" | "other" = "space", order = 0) => ({
  id,
  kind: "interior" as const,
  role,
  note: "",
  storagePath: `shops/s1/photos/${id}.jpg`,
  url,
  order,
});
const STORAGE = "https://firebasestorage.googleapis.com/v0/b/demo/o/";

describe("화면 데이터 (buildLandingView)", () => {
  it("가격·소요 시간은 데이터에서 형식에 맞게 만든다 (없으면 빈 칸)", () => {
    const { view } = buildLandingView(makeShop(), makeLanding(fullSlots()), { today: TEST_TODAY });
    expect(view.menus[0]).toMatchObject({
      name: "보습 관리",
      priceText: "80,000원",
      durationText: "1시간 30분",
      isSignature: true,
    });
    expect(view.menus[1]).toMatchObject({ name: "등 관리", priceText: "", durationText: "" });
  });

  it("진행 중인 이벤트만, 혜택·조건·기간은 데이터 원문으로", () => {
    const { view } = buildLandingView(makeShop(), makeLanding(fullSlots()), { today: TEST_TODAY });
    expect(view.events).toHaveLength(1);
    expect(view.events[0]).toMatchObject({
      title: "가을 이벤트",
      benefitText: "첫 방문 20% 할인",
      conditions: "1인 1회",
      periodText: "2026년 10월 1일 ~ 2026년 10월 31일",
      intro: "처음 오시는 분을 위한 이벤트예요",
    });
  });

  it("메모·주인 uid·요금제는 화면 데이터에 들어가지 않는다", () => {
    const { view } = buildLandingView(makeShop({ plan: "premium" }), makeLanding(fullSlots()), {
      today: TEST_TODAY,
    });
    const json = JSON.stringify(view);
    expect(json).not.toContain("SECRET-OWNER-MEMO");
    expect(json).not.toContain("SECRET-MANAGER-MEMO");
    expect(json).not.toContain("owner-1");
    expect(json).not.toContain("premium");
  });

  it("(확인 필요) 문구는 화면 데이터에 나오지 않고, 제목이 없으면 가게 이름을 쓴다", () => {
    const slots = {
      ...fullSlots(),
      "hero.headline": adopted("(확인 필요)"),
      "faq1.answer": adopted("(확인 필요)"),
    };
    const { view } = buildLandingView(makeShop(), makeLanding(slots), { today: TEST_TODAY });
    expect(JSON.stringify(view)).not.toContain("확인 필요");
    expect(view.hero.headline).toBe("시험 피부관리실");
    expect(view.faq.map((f) => f.question)).not.toContain("회원권을 꼭 끊어야 하나요?");
  });

  it("사진은 우리 Storage 주소만, 첫 화면은 role hero 우선", () => {
    const shop = makeShop({
      photos: [
        photo("a", `${STORAGE}a.jpg`, "space", 0),
        photo("b", "https://evil.example/b.jpg", "hero", 1),
        photo("c", `${STORAGE}c.jpg`, "hero", 2),
        photo("d", "http://127.0.0.1:9199/v0/b/demo/o/d.jpg", "space", 3),
      ],
    });
    const { view } = buildLandingView(shop, null, { today: TEST_TODAY });
    expect(view.hero.photo?.url).toBe(`${STORAGE}c.jpg`);
    expect(view.gallery.map((p) => p.url)).toEqual([`${STORAGE}a.jpg`]);
    expect(view.hero.photo?.alt).toContain("시험 피부관리실");
    const withEmulator = buildLandingView(shop, null, {
      today: TEST_TODAY,
      extraPhotoOrigins: ["http://127.0.0.1:9199/"],
    }).view;
    expect(withEmulator.gallery).toHaveLength(2);
  });

  it("네이버 지도 링크는 주소로 검색한다", () => {
    const { view } = buildLandingView(makeShop(), null, { today: TEST_TODAY });
    expect(view.location.mapUrl).toBe(
      `https://map.naver.com/p/search/${encodeURIComponent("서울 마포구 망원동 1-1")}`,
    );
    expect(view.location.station).toBe("망원역 2번 출구");
  });

  it("템플릿 id: 기본형·빈 값·모르는 값은 차분한 스파", () => {
    expect(designIdFor("basic")).toBe("calm");
    expect(designIdFor(null)).toBe("calm");
    expect(designIdFor("warm")).toBe("warm");
    expect(designIdFor("<script>")).toBe("calm");
  });
});

describe("예약 버튼 (booking.channel)", () => {
  const base = { phone: "02-111-2222", instagram: { handle: "", url: "" } };

  it("네이버 예약·카톡·홈페이지는 https 링크", () => {
    expect(
      bookingCta({
        ...base,
        booking: { channel: "naverBooking", url: "https://booking.naver.com/x", phone: "" },
      }),
    ).toMatchObject({
      kind: "link",
      href: "https://booking.naver.com/x",
      label: "네이버 예약하기",
    });
    expect(
      bookingCta(
        {
          ...base,
          booking: { channel: "kakaoChannel", url: "https://pf.kakao.com/_x", phone: "" },
        },
        "카톡 문의하기",
      )?.label,
    ).toBe("카톡 문의하기");
  });

  it("링크가 https 가 아니면 쓰지 않고 전화로 대신한다", () => {
    for (const url of [
      "javascript:alert(1)",
      "http://booking.naver.com/x",
      "https://user:pw@evil.example/",
      "data:text/html,hi",
      "notaurl",
    ]) {
      const cta = bookingCta(
        { ...base, booking: { channel: "naverBooking", url, phone: "" } },
        "네이버 예약하기",
      );
      expect(cta).toMatchObject({ kind: "tel", href: "tel:021112222", label: "전화 예약하기" });
    }
  });

  it("전화 예약은 tel: 링크, 예약 경로가 없으면 전화 문의로", () => {
    expect(
      bookingCta({ ...base, booking: { channel: "phone", url: "", phone: "010-1234-5678" } }),
    ).toMatchObject({
      kind: "tel",
      href: "tel:01012345678",
    });
    expect(bookingCta({ ...base, booking: { channel: "none", url: "", phone: "" } })).toMatchObject(
      { kind: "tel", label: "예약 문의하기" },
    );
    expect(
      bookingCta({
        phone: "",
        instagram: { handle: "", url: "" },
        booking: { channel: "none", url: "", phone: "" },
      }),
    ).toBeNull();
  });

  it("버튼 글이 다른 예약 경로 이름이면 기본 글로 바꾼다", () => {
    expect(ctaLabelFitsChannel("네이버 예약하기", "kakaoChannel")).toBe(false);
    expect(ctaLabelFitsChannel("예약하기", "kakaoChannel")).toBe(true);
    expect(
      bookingCta(
        {
          ...base,
          booking: { channel: "kakaoChannel", url: "https://pf.kakao.com/_x", phone: "" },
        },
        "네이버 예약하기",
      )?.label,
    ).toBe("카톡 상담하기");
  });

  it("인스타그램 DM 은 인스타그램 프로필로", () => {
    expect(
      bookingCta({
        ...base,
        instagram: { handle: "my_shop", url: "" },
        booking: { channel: "instagramDm", url: "", phone: "" },
      }),
    ).toMatchObject({
      href: "https://www.instagram.com/my_shop/",
      label: "DM 문의하기",
    });
  });
});

describe("링크 도우미", () => {
  it("https 만 통과", () => {
    expect(safeHttpsUrl("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(safeHttpsUrl(" javascript:alert(1)")).toBeNull();
    expect(safeHttpsUrl("https://localhost/")).toBeNull();
  });
  it("전화번호는 숫자만", () => {
    expect(telHref("02-111-2222")).toBe("tel:021112222");
    expect(telHref("+82 10 1234 5678")).toBe("tel:+821012345678");
    expect(telHref("123")).toBeNull();
    expect(telHref("javascript:alert(1)")).toBeNull();
  });
  it("인스타그램: 아이디 모양이 아니면 버림, 다른 사이트 주소도 버림", () => {
    expect(instagramProfile({ handle: "@shop.name", url: "" })?.href).toBe(
      "https://www.instagram.com/shop.name/",
    );
    expect(instagramProfile({ handle: "bad handle<", url: "https://evil.example/x" })).toBeNull();
    expect(instagramProfile({ handle: "", url: "https://www.instagram.com/real_shop/" })).toEqual({
      href: "https://www.instagram.com/real_shop/",
      handle: "real_shop",
    });
  });
});

describe("색 대비", () => {
  it("버튼 글자색은 바탕색에 따라 흰색 또는 짙은 색", () => {
    expect(readableTextOn("#3A6757")).toBe("#FFFFFF");
    expect(readableTextOn("#F2C878")).not.toBe("#FFFFFF");
  });
  it("밝은 브랜드 색도 글자로 쓸 때는 4.5:1 이상이 되게 어둡게", () => {
    const colors = resolveTemplateColors("calm", { primary: "#FFE066", accent: "#FFFFFF" });
    expect(contrastRatio(colors.primaryText, colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.onPrimary, colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(ensureContrast("#305447", "#FFFFFF")).toBe("#305447");
  });
  it("잘못된 색 값은 무시하고 템플릿 기본 색", () => {
    const colors = resolveTemplateColors("warm", { primary: "red;x:url(a)", accent: "#12345" });
    expect(colors.primary).toBe("#A1543A");
  });
});

describe("글자 도우미", () => {
  it("글자 수는 그래핌 기준 (이모지·조합 글자 하나)", () => {
    expect(graphemeLength("가나다")).toBe(3);
    expect(graphemeLength("👍🏽")).toBe(1);
  });
  it("제어 문자·방향 바꾸기 글자를 지운다", () => {
    expect(cleanSingleLine("  안녕\n\t하세요‮\u0000 ")).toBe("안녕 하세요");
  });
  it("(확인 필요) 는 띄어쓰기가 달라도 찾는다", () => {
    expect(isNeedsCheck("( 확인 필요 )")).toBe(true);
    expect(isNeedsCheck("확인해 주세요")).toBe(false);
  });
});
