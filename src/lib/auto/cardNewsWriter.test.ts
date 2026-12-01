import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./analyze", () => ({ AUTO_MODEL: "m", getClient: () => ({}) }));

const { toPlan, innerCount, strayNumber, numbersIn, CardNewsError } = await import("./cardNewsWriter");

const w = {
  cover: "국밥 더 맛있게 먹는 법 3가지",
  tags: ["국밥", "#겨울"],
  pages: [
    { kind: "photo" as const, head: "국물부터 한 숟가락", body: ["처음엔 아무것도 넣지 말고", "국물 맛을 먼저 봐요"], tip: "다대기는 반만" },
    { kind: "text" as const, head: "밥은 반씩 말기", body: ["한 번에 다 말면 불어요", "12시간 끓인 국물이라 진해요"], tip: "" },
    { kind: "list" as const, head: "곁들이면 좋은 것", body: ["깍두기", "새우젓", "부추무침"], tip: "많이 넣지 않기" },
  ],
  summaryTitle: "한 장 요약",
  summary: ["국물 먼저", "밥은 반씩", "곁들이기"],
  save: "저장해 두고 써 보세요",
  shopLine: "매일 아침 사골을 끓여요",
};

describe("카드뉴스 글 단계 (정보형)", () => {
  it("장 수: 4장 = 표지 + 안쪽 2 + 가게 (요약 없음) · 6장 = 안쪽 3 + 요약 · 8장 = 안쪽 5 + 요약", () => {
    expect(innerCount(4)).toEqual({ inner: 2, summary: false });
    expect(innerCount(6)).toEqual({ inner: 3, summary: true });
    expect(innerCount(8)).toEqual({ inner: 5, summary: true });
  });
  it("그림 엔진 넣을 글 순서로 + 장마다 짜임: 사진 + 글 · 글 중심 · 체크 목록(팁 줄 없음)", () => {
    const p = toPlan(w, { topic: "국밥 먹는 법", memo: "사골을 12시간 끓여요", shop: "온기 식당", inner: 3 });
    expect(p.cover).toEqual(["국밥 더 맛있게 먹는 법 3가지", "#국밥 #겨울"]);
    expect(p.inner[0]).toEqual({ look: "cninner", texts: ["01. 국물부터 한 숟가락", "처음엔 아무것도 넣지 말고", "국물 맛을 먼저 봐요", "팁: 다대기는 반만"] });
    expect(p.inner[1]).toEqual({ look: "cntext", texts: ["02. 밥은 반씩 말기", "한 번에 다 말면 불어요", "12시간 끓인 국물이라 진해요"] });
    expect(p.inner[2]).toEqual({ look: "cnlist", texts: ["03. 곁들이면 좋은 것", "깍두기", "새우젓", "부추무침"] });
    expect(p.summary).toEqual(["한 장 요약", "국물 먼저", "밥은 반씩", "곁들이기", "저장해 두고 써 보세요"]);
    expect(p.shop).toEqual(["온기 식당", "매일 아침 사골을 끓여요"]);
  });
  it("메모에 없는 숫자: 설명 줄은 빼고, 제목 · 소제목이면 실패 (장 번호 · 개수 1~10 은 허용)", () => {
    const p = toPlan(w, { topic: "국밥 먹는 법", memo: "", shop: "온기 식당", inner: 3 });
    expect(p.inner[1].texts).toEqual(["02. 밥은 반씩 말기", "한 번에 다 말면 불어요"]);
    expect(() => toPlan({ ...w, cover: "국밥 칼로리 450kcal의 비밀" }, { topic: "국밥", memo: "", shop: "온기 식당", inner: 3 })).toThrow(CardNewsError);
    expect(strayNumber("3가지 방법", new Set())).toBe(false);
    expect(strayNumber("8,000원", new Set())).toBe(true);
    expect(strayNumber("8,000원", new Set(numbersIn("국밥 8,000원")))).toBe(false);
  });
});
