import { describe, expect, it } from "vitest";
import { computeSourceHash, toShopData, toShopDataFull } from "./shopData";
import { emptyShop, exampleShop } from "./testing/fixtures";

describe("toShopData — 문구용 가게 데이터", () => {
  const shop = exampleShop();
  const data = toShopData(shop);

  it("키 순서가 문서 예시와 같다", () => {
    expect(Object.keys(data)).toEqual([
      "name",
      "category",
      "region",
      "intro",
      "strengths",
      "firstVisitFacts",
      "menus",
      "events",
      "hours",
      "parking",
      "booking",
      "instagram",
      "mood",
      "avoidWords",
      "photos",
    ]);
    expect(Object.keys(data.region)).toEqual(["city", "district", "neighborhood", "station", "stationExit", "landmark", "searchNames"]);
    expect(Object.keys(data.menus[0])).toEqual(["id", "name", "description", "isSignature", "hasPrice", "hasDuration"]);
    expect(Object.keys(data.events[0])).toEqual(["id", "title", "benefitText", "conditions", "target", "startDate", "endDate", "active"]);
    expect(Object.keys(data.booking)).toEqual(["channel", "hasPhone"]);
    expect(Object.keys(data.photos[0])).toEqual(["id", "kind", "note"]);
  });

  it("가격·소요 시간 대신 hasPrice·hasDuration 만 넣는다", () => {
    expect(data.menus[0]).toEqual({
      id: "m1",
      name: "수분 진정 관리",
      description: "건조하고 예민해진 피부를 편안하게 가라앉히고 수분을 채워 주는 관리예요.",
      isSignature: true,
      hasPrice: true,
      hasDuration: true,
    });
    expect(data.menus[2]).toMatchObject({ id: "m4", hasPrice: true, hasDuration: false, description: "" });
  });

  it("가격·전화·링크·주소·브랜드 색·메모·영업시간 원문이 들어가지 않는다", () => {
    const json = JSON.stringify(data);
    for (const secret of [
      "70000",
      "02-000-0000",
      "https://",
      "example.com",
      "(예시 주소)",
      "#3A6757",
      "내부 메모",
      "매니저 메모",
      "10:00",
      "example_skin",
    ]) {
      expect(json).not.toContain(secret);
    }
    expect(data).not.toHaveProperty("address");
    expect(data).not.toHaveProperty("phone");
    expect(data).not.toHaveProperty("ownerMemo");
    expect(data).not.toHaveProperty("managerMemo");
    expect(data).not.toHaveProperty("brandColors");
    expect(data.hours).toEqual({ summary: "평일 저녁까지 운영, 일요일 휴무" });
    expect(data.booking).toEqual({ channel: "naverBooking", hasPhone: true });
    expect(data.instagram).toEqual({ hasAccount: true });
  });

  it("비어 있는 가게도 키를 빼지 않고 빈 값으로 넣는다", () => {
    const empty = toShopData(emptyShop());
    expect(empty).toEqual({
      name: "",
      category: "피부관리실",
      region: { city: "", district: "", neighborhood: "", station: "", stationExit: "", landmark: "", searchNames: [] },
      intro: "",
      strengths: [],
      firstVisitFacts: { membershipPolicy: "", careBy: "", afterCare: "", amenities: "", menWelcome: "" },
      menus: [],
      events: [],
      hours: { summary: "" },
      parking: "",
      booking: { channel: "none", hasPhone: false },
      instagram: { hasAccount: false },
      mood: "",
      avoidWords: [],
      photos: [],
    });
  });

  it("메뉴는 order 순서, 제어 문자는 지운다", () => {
    const shop2 = exampleShop({
      menus: [
        { id: "b", name: "둘째\u0007", order: 2 },
        { id: "a", name: "첫째", order: 1 },
      ],
    });
    expect(toShopData(shop2).menus.map((m) => [m.id, m.name])).toEqual([
      ["a", "첫째"],
      ["b", "둘째"],
    ]);
  });
});

describe("toShopDataFull — P9 사실 확인용", () => {
  it("가격·소요 시간·영업시간 원문까지 넣고, 메모·전화·링크는 여전히 뺀다", () => {
    const full = toShopDataFull(exampleShop());
    expect(full.menus[0]).toMatchObject({ id: "m1", price: 70000, durationMin: 60, hasPrice: true });
    expect(full.menus[2]).toMatchObject({ id: "m4", price: 50000, durationMin: null });
    expect(full.hours).toEqual({ summary: "평일 저녁까지 운영, 일요일 휴무", text: "평일 10:00~21:00 · 일요일 휴무" });
    const json = JSON.stringify(full);
    expect(json).not.toContain("02-000-0000");
    expect(json).not.toContain("내부 메모");
    expect(json).not.toContain("https://");
  });
});

describe("computeSourceHash — 데이터 변경 감지", () => {
  const base = exampleShop();
  it("가격만 바뀌면 그대로", () => {
    const priced = exampleShop({ menus: base.menus.map((m) => ({ ...m, price: 99000 })) });
    expect(computeSourceHash(priced)).toBe(computeSourceHash(base));
  });
  it("메뉴 설명·이벤트·mood·avoidWords·firstVisitFacts·region·예약 경로가 바뀌면 달라진다", () => {
    const h = computeSourceHash(base);
    expect(computeSourceHash(exampleShop({ mood: "친근한" }))).not.toBe(h);
    expect(computeSourceHash(exampleShop({ avoidWords: ["저렴"] }))).not.toBe(h);
    expect(computeSourceHash(exampleShop({ booking: { channel: "phone", url: "", phone: "" } }))).not.toBe(h);
    expect(computeSourceHash(exampleShop({ region: { ...base.region, station: "뚝섬역" } }))).not.toBe(h);
    expect(
      computeSourceHash(exampleShop({ menus: base.menus.map((m) => ({ ...m, description: m.description + "!" })) })),
    ).not.toBe(h);
    expect(computeSourceHash(exampleShop({ menus: base.menus.map((m) => ({ ...m, durationMin: null })) }))).not.toBe(h);
  });
});
