import { describe, expect, it } from "vitest";
import { buildFacts, emptyEventForm, isNaverUrl, validateEventForm, type EventForm, type StoreForm } from "./schema";
import { EVENT_FIXTURES, FIXTURE_TODAY } from "./fixtures";

const store: StoreForm = { name: "라온 에스테틱", area: "용호동", phone: "010-1234-5678", address: "", naverBookingUrl: "" };
const event: EventForm = {
  treatments: [{ name: "수분 관리", regularPrice: "70,000", eventPrice: "39,000" }],
  target: "첫 방문 고객, 1인 1회",
  startDate: "2026-11-15",
  endDate: "2026-11-30",
  booking: "naver",
  intro: "",
  notice: "",
};
const check = (s: Partial<StoreForm>, e: Partial<EventForm>) => validateEventForm({ store: { ...store, ...s }, event: { ...event, ...e } }, FIXTURE_TODAY);
const errorsOf = (s: Partial<StoreForm>, e: Partial<EventForm>) => {
  const r = check(s, e);
  return r.ok ? {} : r.errors;
};

describe("행사 입력 검사", () => {
  it("필수 칸을 다 채우면 통과하고 값을 정리한다", () => {
    const r = check({ phone: " 010 1234 5678 " }, { treatments: [{ name: "  수분   관리 ", regularPrice: "70,000원", eventPrice: "39000" }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.store.phone).toBe("01012345678");
    expect(r.event.treatments).toEqual([{ name: "수분 관리", regularPrice: 70000, eventPrice: 39000, durationMin: null, steps: [], recommend: "" }]);
    expect(r.store.features).toEqual([]);
    expect(r.event.kind).toBe("first_visit");
  });

  it("빈 양식은 필수 칸마다 오류", () => {
    const r = validateEventForm({ store: {}, event: emptyEventForm() }, FIXTURE_TODAY);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(
      ["store.name", "store.area", "store.phone", "event.treatments.0.name", "event.treatments.0.eventPrice", "event.target", "event.endDate", "event.booking"].sort(),
    );
  });

  it("주소·네이버 링크·정가·시작일·소개·주의사항은 비워도 된다", () => {
    expect(check({ address: "", naverBookingUrl: "" }, { startDate: "", intro: "", notice: "", treatments: [{ name: "수분 관리", regularPrice: "", eventPrice: "39000" }] }).ok).toBe(true);
  });

  it("가격 형식·행사가 > 정가를 막는다", () => {
    expect(errorsOf({}, { treatments: [{ name: "a", regularPrice: "칠만원", eventPrice: "39000" }] })["event.treatments.0.regularPrice"]).toBeTruthy();
    expect(errorsOf({}, { treatments: [{ name: "a", regularPrice: "", eventPrice: "3.9만" }] })["event.treatments.0.eventPrice"]).toBeTruthy();
    expect(errorsOf({}, { treatments: [{ name: "a", regularPrice: "30000", eventPrice: "39000" }] })["event.treatments.0.eventPrice"]).toBe("행사가가 정가보다 높아요.");
  });

  it("시술은 3개까지만 받는다", () => {
    const t = { name: "a", regularPrice: "", eventPrice: "1000" };
    const r = check({}, { treatments: [t, t, t, t] });
    expect(r.ok && r.event.treatments.length).toBe(3);
  });

  it("기간: 종료일 필수, 시작일보다 빠르면 안 됨, 지난 날짜 안 됨, 없는 날짜 안 됨", () => {
    expect(errorsOf({}, { endDate: "" })["event.endDate"]).toBe("종료일을 골라 주세요.");
    expect(errorsOf({}, { startDate: "2026-11-20", endDate: "2026-11-19" })["event.endDate"]).toBe("종료일이 시작일보다 빨라요.");
    expect(errorsOf({}, { startDate: "", endDate: "2026-11-12" })["event.endDate"]).toBe("이미 지난 날짜예요.");
    expect(errorsOf({}, { endDate: "2026-02-30" })["event.endDate"]).toBeTruthy();
    expect(check({}, { startDate: "", endDate: FIXTURE_TODAY }).ok).toBe(true);
  });

  it("전화번호 형식을 검사한다", () => {
    for (const ok of ["010-1234-5678", "02-123-4567", "051 765 4321", "1588-1234", "0505-1234-5678", "070-1234-5678"]) expect(check({ phone: ok }, {}).ok, ok).toBe(true);
    for (const bad of ["010-123", "12345", "abc", "010-1234-56789"]) expect(errorsOf({ phone: bad }, {})["store.phone"], bad).toBe("전화번호 형식을 확인해 주세요.");
  });

  it("예약 링크는 네이버 https 링크만", () => {
    expect(isNaverUrl("https://naver.me/abc")).toBe(true);
    expect(isNaverUrl("https://m.booking.naver.com/booking/13/bizes/1")).toBe(true);
    expect(isNaverUrl("http://naver.me/abc")).toBe(false);
    expect(isNaverUrl("https://evilnaver.com/x")).toBe(false);
    expect(isNaverUrl("https://naver.com.evil.io/x")).toBe(false);
    expect(errorsOf({ naverBookingUrl: "https://example.com" }, {})["store.naverBookingUrl"]).toBeTruthy();
  });

  it("예약 방법은 세 가지 중 하나", () => {
    expect(errorsOf({}, { booking: "" })["event.booking"]).toBeTruthy();
    expect(errorsOf({}, { booking: "kakao" as EventForm["booking"] })["event.booking"]).toBeTruthy();
  });

  it("긴 글은 막고, 줄바꿈·제어 문자는 한 칸으로", () => {
    expect(errorsOf({ name: "가".repeat(31) }, {})["store.name"]).toBeTruthy();
    const r = check({ name: "라온\n에스테틱\u0007" }, {});
    expect(r.ok && r.store.name).toBe("라온 에스테틱");
  });
});

describe("2.1 선택 항목 (가게 특징·소요 시간·관리 순서·추천 대상)", () => {
  it("비워도 통과하고, 채우면 정리해 facts 에 담는다", () => {
    const r = check(
      { features: [" 1인 프라이빗 룸 ", "", "주차 가능"], address: "부산광역시 남구 용호로 100" },
      { treatments: [{ name: "등 관리", regularPrice: "", eventPrice: "39000", duration: "60분", steps: "1. 등 전체 스트레칭\n- 아로마 오일 관리 → 온열 마무리\n", recommend: " 오래 앉아서 일하시는 분 " }] },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.store.features).toEqual(["1인 프라이빗 룸", "주차 가능"]);
    expect(r.event.treatments[0]).toMatchObject({ durationMin: 60, steps: ["등 전체 스트레칭", "아로마 오일 관리", "온열 마무리"], recommend: "오래 앉아서 일하시는 분" });
    const f = buildFacts(r.store, r.event);
    expect(f.region).toBe("부산 남구");
    expect(f.treatments[0]).toMatchObject({ duration: "60분", steps: ["등 전체 스트레칭", "아로마 오일 관리", "온열 마무리"], recommend: "오래 앉아서 일하시는 분" });
  });

  it("개수·길이·형식을 막는다", () => {
    expect(errorsOf({ features: ["a", "b", "c", "d"] }, {})["store.features"]).toBeTruthy();
    const t = (o: object) => ({ treatments: [{ name: "a", regularPrice: "", eventPrice: "1000", ...o }] });
    expect(errorsOf({}, t({ duration: "한시간" }))["event.treatments.0.duration"]).toBeTruthy();
    expect(errorsOf({}, t({ steps: "a\nb\nc\nd\ne" }))["event.treatments.0.steps"]).toBeTruthy();
    expect(errorsOf({}, t({ recommend: "가".repeat(41) }))["event.treatments.0.recommend"]).toBeTruthy();
  });
});

describe("그대로 들어가야 할 값 (facts)", () => {
  it("가격·할인율·기간·전화·예약 방법을 표기 문자열로 만든다", () => {
    const r = check({}, {});
    if (!r.ok) throw new Error("검사 실패");
    const f = buildFacts(r.store, r.event);
    expect(f).toMatchObject({
      country: "KR",
      language: "ko",
      storeName: "라온 에스테틱",
      area: "용호동",
      phone: "010-1234-5678",
      address: null,
      period: "11월 15일(일) ~ 11월 30일(월)",
      target: "첫 방문 고객, 1인 1회",
      booking: "네이버 예약",
      notice: null,
    });
    expect(f.treatments).toEqual([{ name: "수분 관리", eventPrice: "39,000원", regularPrice: "70,000원", discount: "44%", duration: null, steps: [], recommend: null }]);
    expect(f.region).toBeNull();
    expect(f.features).toEqual([]);
  });
});

describe("고정 시험 데이터 3개", () => {
  it("6개(기본 3 + 선택 항목을 채운 3)가 있고 모두 검사를 통과한다", () => {
    expect(EVENT_FIXTURES).toHaveLength(6);
    expect(new Set(EVENT_FIXTURES.map((f) => f.id)).size).toBe(6);
    for (const fx of EVENT_FIXTURES) {
      const r = validateEventForm({ store: fx.store, event: fx.event }, FIXTURE_TODAY);
      expect(r.ok, fx.id).toBe(true);
    }
  });

  it("표기 결과가 바뀌지 않는다 (바뀌면 형식 함수가 바뀐 것)", () => {
    const facts = EVENT_FIXTURES.slice(0, 3).map((fx) => {
      const r = validateEventForm({ store: fx.store, event: fx.event }, FIXTURE_TODAY);
      if (!r.ok) throw new Error(fx.id);
      return buildFacts(r.store, r.event);
    });
    expect(facts.map((f) => [f.period, f.phone, f.booking, f.treatments.map((t) => [t.eventPrice, t.regularPrice, t.discount])])).toEqual([
      ["12월 31일(금)까지", "010-1234-5678", "네이버 예약", [["39,000원", "70,000원", "44%"]]],
      [
        "11월 1일(월) ~ 11월 30일(화)",
        "051-765-4321",
        "전화 예약",
        [
          ["49,000원", "80,000원", "39%"],
          ["15,000원", null, null],
          ["9,900원", "15,000원", "34%"],
        ],
      ],
      [
        "2027년 12월 20일(월) ~ 2028년 1월 10일(월)",
        "02-333-4444",
        "네이버 예약·전화 예약",
        [
          ["55,000원", "90,000원", "39%"],
          ["15,000원", "30,000원", "50%"],
        ],
      ],
    ]);
  });
});
