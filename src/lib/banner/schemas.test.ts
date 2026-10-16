import { describe, expect, it } from "vitest";
import { checkConditionsShort, cleanSlotTexts, missingRestrictionWords, noticeFormSchema, saveBannerCopySchema, saveConditionsShortSchema } from "./schemas";

describe("배너 문구 저장 요청 검사", () => {
  const base = { shopId: "s1", bannerType: "event", targetId: "e1", sizes: {} };
  it("모르는 필드(plan·uid 등)는 거절", () => {
    expect(saveBannerCopySchema.safeParse({ ...base, plan: "premium" }).success).toBe(false);
    expect(saveBannerCopySchema.safeParse({ ...base, sizes: { square: { title: { text: "a", source: "ai" } } } }).success).toBe(false);
  });
  it("모르는 크기·종류는 거절", () => {
    expect(saveBannerCopySchema.safeParse({ ...base, sizes: { huge: {} } }).success).toBe(false);
    expect(saveBannerCopySchema.safeParse({ ...base, bannerType: "poster" }).success).toBe(false);
  });
  it("id 에 경로 글자(/)가 있으면 거절", () => {
    expect(saveBannerCopySchema.safeParse({ ...base, shopId: "a/b" }).success).toBe(false);
    expect(saveBannerCopySchema.safeParse({ ...base, targetId: "../x" }).success).toBe(false);
    expect(saveBannerCopySchema.safeParse({ ...base, photoId: "p 1" }).success).toBe(false);
  });
  it("정상 요청", () => {
    const parsed = saveBannerCopySchema.parse({ ...base, sizes: { square: { title: { text: "첫 방문", generationId: "g1" } } } });
    expect(parsed.photoId).toBe("");
  });
});

describe("칸·글자 수 검사 (cleanSlotTexts)", () => {
  it("크기별 최대 글자 수", () => {
    expect(cleanSlotTexts("event", { square: { title: { text: "가".repeat(12) } } }).ok).toBe(true);
    const tooLong = cleanSlotTexts("event", { square: { title: { text: "가".repeat(13) } } });
    expect(tooLong).toEqual({ ok: false, message: "정사각 배너의 제목은(는) 12자까지 쓸 수 있어요." });
    expect(cleanSlotTexts("event", { story: { title: { text: "가".repeat(16) } } }).ok).toBe(true);
  });
  it("이 배너 종류에 없는 칸은 거절", () => {
    expect(cleanSlotTexts("event", { square: { header: { text: "메뉴" } } }).ok).toBe(false);
    expect(cleanSlotTexts("menuBoard", { square: { title: { text: "제목" } } }).ok).toBe(false);
    expect(cleanSlotTexts("event", { square: { __proto__x: { text: "x" } } }).ok).toBe(false);
  });
  it("줄바꿈·제어 문자를 지우고, 빈 칸은 빼고, 생성 기록 id 는 그대로", () => {
    expect(cleanSlotTexts("notice", { square: { title: { text: "휴무\n안내", generationId: "g1" }, subtitle: { text: "  \n " } } })).toEqual({
      ok: true,
      sizes: { square: { title: { text: "휴무 안내", generationId: "g1" } } },
    });
  });
});

describe("공지 입력", () => {
  it("종류는 정해진 것만, 내용은 80자까지, 날짜는 진짜 날짜·순서", () => {
    expect(noticeFormSchema.safeParse({ kind: "휴무", text: "쉬어요", startDate: "2026-10-26", endDate: null }).success).toBe(true);
    expect(noticeFormSchema.safeParse({ kind: "<script>", text: "쉬어요", startDate: null, endDate: null }).success).toBe(false);
    expect(noticeFormSchema.safeParse({ kind: "휴무", text: "가".repeat(81), startDate: null, endDate: null }).success).toBe(false);
    expect(noticeFormSchema.safeParse({ kind: "휴무", text: " \n ", startDate: null, endDate: null }).success).toBe(false);
    expect(noticeFormSchema.safeParse({ kind: "휴무", text: "쉬어요", startDate: "2026-02-30", endDate: null }).success).toBe(false);
    expect(noticeFormSchema.safeParse({ kind: "휴무", text: "쉬어요", startDate: "2026-10-27", endDate: "2026-10-26" }).success).toBe(false);
  });
  it("내용의 줄바꿈은 공백으로", () => {
    expect(noticeFormSchema.parse({ kind: "기타", text: "첫 줄\n둘째 줄", startDate: null, endDate: null }).text).toBe("첫 줄 둘째 줄");
  });
});

describe("줄인 조건 줄 검사 (P3-1)", () => {
  const original = "1인 1회 한정, 예약 필수, 다른 이벤트와 중복 적용 불가, 현장 결제 시에만 적용";
  it("통과: 숫자·제한어가 그대로이고 글자 수 이하", () => {
    expect(checkConditionsShort(original, "1인 1회 한정·예약 필수·중복 불가·현장 결제", "square")).toEqual({
      ok: true,
      text: "1인 1회 한정·예약 필수·중복 불가·현장 결제",
    });
  });
  it("숫자가 바뀌거나 빠지면 거절", () => {
    expect(checkConditionsShort(original, "1인 2회 한정·예약 필수·중복 불가·현장 결제", "square").ok).toBe(false);
    expect(checkConditionsShort(original, "1인 한정·예약 필수·중복 불가·현장 결제", "square").ok).toBe(false);
  });
  it("제한어가 빠지면 거절", () => {
    expect(missingRestrictionWords(original, "1인 1회 한정·예약 필수·중복 불가")).toEqual(["현장 결제"]);
    expect(checkConditionsShort(original, "1인 1회 한정·예약 필수·중복 불가", "square").ok).toBe(false);
  });
  it("글자 수를 넘으면 거절", () => {
    expect(checkConditionsShort(original, "1인 1회 한정, 예약 필수, 타 이벤트 중복 불가, 현장 결제만", "square").ok).toBe(false);
  });
  it("요청 모양", () => {
    expect(saveConditionsShortSchema.safeParse({ shopId: "s1", eventId: "e1", versions: { square: "x" } }).success).toBe(true);
    expect(saveConditionsShortSchema.safeParse({ shopId: "s1", eventId: "e1", versions: { huge: "x" } }).success).toBe(false);
  });
});
