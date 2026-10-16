import { describe, expect, it } from "vitest";
import { calendarFor, calendarForMonth, calendarWeeks, seasonOf } from "./calendar";
import { assembleInstagramCaption, assemblePlaceNewsBody, eventBlock, shopInfoBlock } from "./service/blocks";
import { exampleShop } from "./testing/fixtures";

describe("계절·기념일·주차", () => {
  it("계절", () => {
    expect([1, 3, 6, 9, 12].map(seasonOf)).toEqual(["겨울", "봄", "여름", "가을", "겨울"]);
  });

  it("음력 명절을 계산한다 (2026 설날 2/17, 부처님오신날 5/24, 추석 9/25)", () => {
    expect(calendarForMonth("2026-02").find((e) => e.name === "설날")?.date).toBe("2026-02-17");
    expect(calendarForMonth("2026-05").find((e) => e.name === "부처님오신날")?.date).toBe("2026-05-24");
    expect(calendarForMonth("2026-09").find((e) => e.name === "추석")?.date).toBe("2026-09-25");
    expect(calendarForMonth("2027-02").find((e) => e.name === "설날")?.date).toBe("2027-02-07");
  });

  it("P6 calendar: 오늘 이후 항목만 (시즌은 그 달 1일)", () => {
    const list = calendarFor("2026-10-16", "2026-11");
    expect(list.some((e) => e.name === "한글날")).toBe(false);
    expect(list.some((e) => e.name === "빼빼로데이" && e.date === "2026-11-11")).toBe(true);
    expect(list.every((e) => e.kind === "season" || e.date >= "2026-10-16")).toBe(true);
  });

  it("P7 calendarWeeks: 월요일 시작, 그 달 안으로 자름, 빠진 날 없음", () => {
    const weeks = calendarWeeks("2026-11");
    expect(weeks[0]).toMatchObject({ weekIndex: 1, startDate: "2026-11-01", endDate: "2026-11-01" });
    expect(weeks[1]).toMatchObject({ startDate: "2026-11-02", endDate: "2026-11-08" });
    expect(weeks[weeks.length - 1].endDate).toBe("2026-11-30");
    expect(weeks.find((w) => w.holidays.includes("빼빼로데이"))?.weekIndex).toBe(3);
  });
});

describe("서버가 붙이는 데이터 블록", () => {
  const shop = exampleShop();
  const event = shop.events[0];

  it("이벤트 안내: 혜택·조건·기간 원문", () => {
    expect(eventBlock(event)).toBe("[이벤트 안내] 가을 첫 방문 이벤트\n혜택: 첫 방문 20% 할인\n조건: 1인 1회, 다른 이벤트와 중복 적용 불가\n기간: 10월 1일 ~ 11월 30일");
  });

  it("가게 정보: 상호, 동네·역, 예약 경로 (전화 예약이면 번호)", () => {
    expect(shopInfoBlock(shop)).toBe("예시 피부관리실 · 성수동 성수역 3번 출구\n예약: 네이버 예약 (프로필 링크)");
    expect(shopInfoBlock({ ...shop, booking: { channel: "phone", url: "", phone: "" } })).toContain("전화 02-000-0000");
  });

  it("캡션 순서: hook → body → 이벤트 안내 → bookingGuide → 가게 정보 → 해시태그", () => {
    const caption = assembleInstagramCaption(shop, { hook: "H", body: "B", bookingGuide: "G", hashtags: ["a", "b"] }, "eventPromo", { event });
    const parts = caption.split("\n\n");
    expect(parts[0]).toBe("H");
    expect(parts[1]).toBe("B");
    expect(parts[2]).toContain("[이벤트 안내]");
    expect(parts[3]).toBe("G");
    expect(parts[4]).toContain("예시 피부관리실");
    expect(parts[5]).toBe("#a #b");
  });

  it("플레이스 소식: 본문 아래 공지 일정", () => {
    expect(assemblePlaceNewsBody("본문", { notice: { kind: "휴무", text: "x", startDate: "2026-10-26", endDate: "2026-10-26" } })).toBe("본문\n\n[휴무] 일정: 10월 26일");
  });
});
