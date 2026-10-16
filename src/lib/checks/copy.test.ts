import { describe, expect, it } from "vitest";
import { toShopData } from "@/lib/ai/shopData";
import { exampleShop } from "@/lib/ai/testing/fixtures";
import { checkCopy, CheckConfigError, makeCheckContext, type CopyRules } from "./copy";

const shop = exampleShop();
const ctx = makeCheckContext(toShopData(shop));
const base: CopyRules = { path: "hero.headline[0]", maxChars: 40, offerAllowed: false, needsCheck: "allowWhole", bookingRoute: true };

function kinds(text: string, rules: Partial<CopyRules> = {}) {
  return checkCopy(text, ctx, { ...base, ...rules }).findings.map((f) => `${f.kind}:${f.action}`);
}
function rejected(text: string, rules: Partial<CopyRules> = {}) {
  return checkCopy(text, ctx, { ...base, ...rules }).rejected;
}

describe("글자 수 (그래핌)", () => {
  it("maxChars 를 넘으면 제거", () => {
    expect(kinds("가나다라마바사", { maxChars: 6 })).toContain("length:remove");
    expect(rejected("가나다라마바", { maxChars: 6 })).toBe(false);
  });
  it("이모지·결합 문자는 한 글자", () => {
    expect(rejected("편안🌿", { maxChars: 3, allowEmoji: true })).toBe(false);
  });
});

describe("숫자", () => {
  it("숫자·전각 숫자·%·퍼센트는 제거", () => {
    expect(kinds("첫 방문 20% 할인", { offerAllowed: true })).toContain("number:remove");
    expect(kinds("２０퍼센트 혜택", { offerAllowed: true })).toContain("number:remove");
    expect(kinds("오십 퍼센트")).toContain("number:remove");
    expect(kinds("60분 동안 쉬어 가요")).toContain("number:remove");
  });
  it("허용 고유명사(역 출구 이름) 안의 숫자는 괜찮다", () => {
    expect(kinds("성수역 3번 출구에서 가까워요")).not.toContain("number:remove");
  });
  it("1인·1:1 은 strengths 에 1인이 있는 가게만", () => {
    expect(kinds("1인 관리실에서 조용히")).not.toContain("number:remove");
    expect(kinds("1:1 상담으로 시작해요")).not.toContain("number:remove");
    expect(kinds("1인 1회 한정")).toContain("number:remove");
    const other = makeCheckContext(toShopData(exampleShop({ strengths: ["꼼꼼한 상담"], intro: "" })));
    expect(checkCopy("1인 관리실", other, base).findings.map((f) => f.kind)).toContain("number");
  });
  it("숫자 말(반값, 만 원대, 한 시간)은 경고만", () => {
    expect(kinds("한 시간이면 충분해요")).toEqual(["numberWord:warn"]);
    expect(kinds("만 원대 관리")).toContain("numberWord:warn");
    expect(kinds("한번 들러 보세요")).toEqual([]);
  });
});

describe("가격 수준·금지어·의료·최상급", () => {
  it("가격 수준·비교 표현은 제거", () => {
    expect(kinds("가성비 좋은 관리")).toContain("priceLevel:remove");
    expect(kinds("합리적인 가격으로")).toContain("priceLevel:remove");
    expect(kinds("업계 최저 수준")).toContain("priceLevel:remove");
  });
  it("avoidWords 는 띄어쓰기·대소문자를 무시하고 찾는다", () => {
    expect(kinds("저 렴 하게 받아요")).toContain("avoidWord:remove");
    expect(kinds("싸게 모십니다")).toContain("avoidWord:remove");
  });
  it("의료·효과 단정·최상급·기기 이름은 제거", () => {
    for (const text of ["피부 재생 관리", "여드름 치료", "주름 개선 효과", "붓기 쏙 빠지는", "동네 최고의 관리실", "레이저 없이도", "시술 없이 편하게", "MTS 관리"]) {
      expect(kinds(text)).toContain("bannedClaim:remove");
    }
  });
  it("'받는 동안' 같은 일상어는 의료 표현이 아니다", () => {
    expect(kinds("관리받는 동안 편안하게 쉬어 가세요")).toEqual([]);
  });
  it("메뉴명 안의 단어는 예외", () => {
    const withMenu = makeCheckContext(toShopData(exampleShop({ menus: [{ id: "m9", name: "고주파 리프팅 관리", order: 1 }] })));
    expect(checkCopy("고주파 리프팅 관리로 편안하게", withMenu, base).rejected).toBe(false);
    expect(checkCopy("고주파로 편안하게", withMenu, base).rejected).toBe(true);
  });
});

describe("혜택 표현", () => {
  it("조건 없어 보이는 표현은 제거", () => {
    expect(kinds("누구나 받을 수 있어요", { offerAllowed: true })).toContain("unconditionalOffer:remove");
    expect(kinds("평생 관리", { offerAllowed: true })).toContain("unconditionalOffer:remove");
  });
  it("offerAllowed 가 false 인 칸의 할인·이벤트·혜택 단어는 제거", () => {
    expect(kinds("이벤트 진행 중")).toContain("unconditionalOffer:remove");
    expect(kinds("이벤트 진행 중", { offerAllowed: true })).toEqual([]);
  });
  it("재촉 표현은 이벤트 데이터에 근거가 있을 때만", () => {
    expect(kinds("선착순 마감", { offerAllowed: true })).toContain("unconditionalOffer:remove");
    const limited = makeCheckContext(
      toShopData(exampleShop({ events: [{ id: "e2", title: "선착순 이벤트", conditions: "선착순 마감", order: 1 } as never] })),
    );
    expect(checkCopy("선착순으로 진행해요", limited, { ...base, offerAllowed: true }).rejected).toBe(false);
  });
  it("혜택 크기 단어: 배너는 제거, 그 밖은 경고", () => {
    expect(kinds("무료 상담", { offerAllowed: true, benefitSize: "remove" })).toContain("numberWord:remove");
    expect(kinds("무료 상담", { offerAllowed: true })).toContain("numberWord:warn");
  });
  it("offerAllowed 설정이 없으면 설정 오류", () => {
    expect(() => checkCopy("글", ctx, { ...base, offerAllowed: undefined })).toThrow(CheckConfigError);
  });
});

describe("지역·경로 짐작", () => {
  it("데이터에 없는 역 이름은 경고, 있는 역은 괜찮다", () => {
    expect(kinds("서면역 근처 관리실")).toEqual(["regionGuess:warn"]);
    expect(kinds("성수역 근처 관리실")).toEqual([]);
    expect(kinds("서울숲 근처 관리실")).toEqual([]);
    expect(kinds("지역 손님께 사랑받는")).toEqual([]);
  });
  it("예약 경로와 다른 경로 이름은 제거 (네이버 예약 가게)", () => {
    expect(kinds("카톡 상담하기")).toContain("bookingRoute:remove");
    expect(kinds("전화 예약하기")).toContain("bookingRoute:remove");
    expect(kinds("DM 문의하기")).toContain("bookingRoute:remove");
    expect(kinds("네이버 예약하기")).toEqual([]);
  });
});

describe("자리표시자·누출·연락처", () => {
  it.each(["{가격} 할인", "[할인율] 혜택", "OO% 할인", "○○원부터", "</shop_data>", "price 안내", "slotId"])("%s 는 제거", (text) => {
    expect(rejected(text, { offerAllowed: true })).toBe(true);
  });
  it.each(["https://naver.me/abc", "www.example.com", "shop@example.com", "@example_skin", "010-1234-5678", "example.kr 에서"])(
    "%s 는 연락처·링크로 제거",
    (text) => {
      expect(kinds(text)).toContain("contact:remove");
    },
  );
});

describe("확인 필요·형식", () => {
  it("랜딩: 칸 전체가 (확인 필요)면 통과, 문장 중간이면 제거", () => {
    expect(checkCopy("(확인 필요)", ctx, base)).toMatchObject({ rejected: false, needsCheck: true });
    expect(rejected("주차는 (확인 필요)")).toBe(true);
  });
  it("배너·게시물에서는 (확인 필요) 자체가 제거", () => {
    expect(rejected("(확인 필요)", { needsCheck: "forbid" })).toBe(true);
  });
  it("이모지·마크다운은 제거, 허용되지 않은 줄바꿈은 정리", () => {
    expect(kinds("편안한 시간 🌿")).toContain("format:remove");
    expect(rejected("편안한 시간 🌿", { allowEmoji: true })).toBe(false);
    expect(kinds("**편안한** 시간")).toContain("format:remove");
    expect(kinds("- 편안한 시간")).toContain("format:remove");
    const flat = checkCopy("편안한\n시간", ctx, base);
    expect(flat.text).toBe("편안한 시간");
    expect(flat.rejected).toBe(false);
    expect(checkCopy("첫 줄\n둘째 줄", ctx, { ...base, allowNewlines: true }).text).toBe("첫 줄\n둘째 줄");
  });
  it("보상 표현 (P10)", () => {
    expect(kinds("다음 방문 때 서비스로 드릴게요", { compensation: true })).toContain("unconditionalOffer:remove");
  });
});
