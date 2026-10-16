import { describe, expect, it } from "vitest";
import { BannerTargetMissingError, buildBannerModel, conditionLineFor, defaultNoticeTitle, photoFor, slotText } from "./model";
import { makeEntry, makeShop } from "./testing/fixtures";

const TODAY = "2026-10-16";

describe("이벤트 배너 내용", () => {
  it("숫자(혜택·기간)는 가게 데이터에서, 글 칸은 채택 문구에서", () => {
    const model = buildBannerModel({
      shop: makeShop(),
      bannerType: "event",
      size: "square",
      eventId: "e1",
      entry: makeEntry("event", "e1", { square: { title: "첫 방문 이벤트", subtitle: "편안하게", ctaLine: "네이버에서 예약하세요" } }),
      today: TODAY,
    });
    expect(model).toMatchObject({
      kind: "event",
      title: "첫 방문 이벤트",
      benefit: "첫 방문 20% 할인",
      target: "첫 방문 손님",
      period: "10월 1일(목) ~ 11월 30일(월)",
      conditions: "1인 1회, 다른 이벤트와 중복 적용 불가",
      conditionsTooLong: false,
      phone: "02-000-0000",
      location: "성수역 3번 출구",
      width: 1080,
      height: 1080,
    });
  });

  it("문구를 아직 안 골랐으면 이벤트 이름·예약 경로별 기본 안내", () => {
    const model = buildBannerModel({ shop: makeShop(), bannerType: "event", size: "story", eventId: "e1", entry: null, today: TODAY });
    expect(model).toMatchObject({ title: "가을 첫 방문 이벤트", subtitle: "", ctaLine: "네이버에서 예약하세요" });
  });

  it("없는 이벤트면 BannerTargetMissingError", () => {
    expect(() => buildBannerModel({ shop: makeShop(), bannerType: "event", size: "square", eventId: "zz", entry: null, today: TODAY })).toThrow(
      BannerTargetMissingError,
    );
  });

  it("글 칸에 들어 있는 줄바꿈·제어 문자는 지운다", () => {
    const model = buildBannerModel({
      shop: makeShop(),
      bannerType: "event",
      size: "square",
      eventId: "e1",
      entry: makeEntry("event", "e1", { square: { title: "첫\n방문‮" } }),
      today: TODAY,
    });
    expect(model.kind === "event" && model.title).toBe("첫 방문");
  });
});

describe("크기별 문구 빌려 쓰기", () => {
  const entry = makeEntry("event", "e1", { square: { title: "첫 방문 이벤트" }, story: { subtitle: "아주 긴 부제 문장이 스토리에만 들어 있어요 정말 길게" } });
  it("그 크기에 없으면 다른 크기 문구 중 글자 수에 맞는 것", () => {
    expect(slotText(entry, "portrait", "title")).toBe("첫 방문 이벤트");
  });
  it("다른 크기 문구가 이 크기 글자 수보다 길면 빌리지 않는다", () => {
    expect(slotText(entry, "square", "subtitle")).toBe("");
  });
});

describe("조건 줄", () => {
  const event = { conditions: "1인 1회 한정, 예약 필수, 다른 이벤트와 중복 적용 불가, 현장 결제 시에만 적용", conditionsShort: {} };
  it("원문이 짧으면 원문", () => {
    expect(conditionLineFor({ conditions: "1인 1회", conditionsShort: {} }, "square")).toEqual({ text: "1인 1회", tooLong: false });
  });
  it("길고 줄인 문장이 있으면 줄인 문장", () => {
    expect(conditionLineFor({ ...event, conditionsShort: { square: "1인 1회·예약 필수·중복 불가" } }, "square")).toEqual({
      text: "1인 1회·예약 필수·중복 불가",
      tooLong: false,
    });
  });
  it("길고 줄인 문장이 없으면 원문 그대로 (조건은 절대 빼지 않음)", () => {
    expect(conditionLineFor(event, "square")).toEqual({ text: event.conditions, tooLong: true });
  });
});

describe("메뉴판", () => {
  it("메뉴 순서대로, 가격·소요 시간은 표시 형식으로, 넘치면 '외 N개'", () => {
    const shop = makeShop({
      menus: Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, name: `메뉴${i}`, description: "", isSignature: false, price: 10000, durationMin: 90, order: 9 - i })),
    });
    const model = buildBannerModel({ shop, bannerType: "menuBoard", size: "square", entry: null, today: TODAY });
    if (model.kind !== "menuBoard") throw new Error("menuBoard");
    expect(model.rows).toHaveLength(6);
    expect(model.rows[0]).toMatchObject({ name: "메뉴8", price: "10,000원", duration: "1시간 30분" });
    expect(model.moreCount).toBe(3);
    expect(model.header).toBe("관리 메뉴 안내");
    expect(model.tagline).toBe("성수동 골목 안 조용한 관리실");
  });
  it("가격·시간이 없으면 빈 칸 (지어내지 않음)", () => {
    const model = buildBannerModel({ shop: makeShop(), bannerType: "menuBoard", size: "story", entry: null, today: TODAY });
    expect(model.kind === "menuBoard" && model.rows[2]).toMatchObject({ name: "등 관리", price: "", duration: "" });
  });
  it("메뉴가 없으면 BannerTargetMissingError", () => {
    expect(() => buildBannerModel({ shop: makeShop({ menus: [] }), bannerType: "menuBoard", size: "square", entry: null, today: TODAY })).toThrow(
      BannerTargetMissingError,
    );
  });
});

describe("공지", () => {
  it("날짜는 공지 데이터에서, 제목이 없으면 종류로", () => {
    const entry = makeEntry("notice", "n_12345678", {}, { notice: { kind: "휴무", text: "쉬어 갑니다", startDate: "2026-10-26", endDate: null } });
    const model = buildBannerModel({ shop: makeShop(), bannerType: "notice", size: "square", entry, today: TODAY });
    expect(model).toMatchObject({ kind: "notice", title: "휴무 안내", period: "10월 26일(월)부터", text: "쉬어 갑니다", badge: "휴무" });
    expect(defaultNoticeTitle("기타")).toBe("안내 말씀");
  });
  it("공지가 없으면 BannerTargetMissingError", () => {
    expect(() => buildBannerModel({ shop: makeShop(), bannerType: "notice", size: "square", entry: null, today: TODAY })).toThrow(BannerTargetMissingError);
  });
});

describe("배경 사진", () => {
  it("이 가게 사진 폴더의 사진만", () => {
    const shop = makeShop();
    expect(photoFor(shop, "p1")).toEqual({ id: "p1", storagePath: "shops/s1/photos/a.jpg" });
    expect(photoFor(shop, "")).toBeNull();
    expect(photoFor(shop, "nope")).toBeNull();
    const other = makeShop({ photos: [{ ...shop.photos[0], storagePath: "shops/other/photos/a.jpg" }] });
    expect(photoFor(other, "p1")).toBeNull();
    const sneaky = makeShop({ photos: [{ ...shop.photos[0], storagePath: "shops/s1/photos/../../other/x.jpg" }] });
    expect(photoFor(sneaky, "p1")).toBeNull();
  });
});
