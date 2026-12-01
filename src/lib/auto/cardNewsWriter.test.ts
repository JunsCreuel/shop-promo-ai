import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./analyze", () => ({ AUTO_MODEL: "m", getClient: () => ({}) }));

const { toPages, strayNumber, numbersIn, CardNewsError } = await import("./cardNewsWriter");

const blank = { sub: "", lines: [] as string[], tip: "", rows: [] as { label: "Point"; value: string }[], items: [] as never[], scene: "s" };

describe("카드뉴스 에이전트 글 단계 — 분야별 장 만들기", () => {
  it("여행: 큰 표지[칩 · 제목 · 부제 · #태그] → 이름표 줄 장(칩이 맨 앞) → 마무리(칩 · 제목 · 권유 · 계정)", () => {
    const w = {
      chip: "강릉 핫플 요약 zip",
      cover: { title: "겨울에 꺼내 보는 강릉 핫플 2", sub: "이번 주말 노을 명소", tags: ["강릉여행", "#주말나들이"], scene: "sunset alley" },
      pages: [
        { ...blank, kind: "spot" as const, head: "안목해변", sub: "노을이 예뻐요", rows: [{ label: "Point" as const, value: "커피거리" }, { label: "Tip" as const, value: "오후 5시 방문" }, { label: "위치" as const, value: "창해로 17" }] },
      ],
      summary: { title: "", lines: [], save: "" },
      closing: { title: "같이 가고 싶은 곳", cta: "친구 태그하기", scene: "picnic" },
    };
    const pages = toPages(w, { category: "travel", topic: "강릉 여행", answers: { spots: "안목해변 — 노을, 창해로 17", tips: "오후 5시" }, account: "@trip", total: 6 });
    expect(pages.map((p) => p.look)).toEqual(["cnbigcover", "cnspot", "cnclose"]);
    expect(pages[0].texts).toEqual(["강릉 핫플 요약 zip", "겨울에 꺼내 보는 강릉 핫플 2", "이번 주말 노을 명소", "#강릉여행 #주말나들이"]);
    expect(pages[1].texts).toEqual(["강릉 핫플 요약 zip", "안목해변", "노을이 예뻐요", "Point 커피거리", "Tip 오후 5시 방문", "위치 창해로 17"]);
    expect(pages[2].texts).toEqual(["강릉 핫플 요약 zip", "같이 가고 싶은 곳", "친구 태그하기", "@trip"]);
  });
  it("정보: 작은 표지 · 번호 안쪽 장(사진 + 글 · 체크 목록) · 요약 · 계정이 없으면 마무리 장 없음", () => {
    const w = {
      chip: "",
      cover: { title: "국밥 더 맛있게 먹는 법 3가지", sub: "", tags: ["국밥"], scene: "gukbap" },
      pages: [
        { ...blank, kind: "photo" as const, head: "국물부터 한 숟가락", lines: ["처음엔 그대로", "국물 맛을 먼저 봐요"], tip: "다대기는 반만" },
        { ...blank, kind: "list" as const, head: "곁들이면 좋은 것", lines: ["깍두기", "새우젓"] },
      ],
      summary: { title: "한 장 요약", lines: ["국물 먼저", "곁들이기"], save: "저장해 두세요" },
      closing: { title: "", cta: "", scene: "" },
    };
    const pages = toPages(w, { category: "info", topic: "국밥", answers: {}, account: "", total: 6 });
    expect(pages.map((p) => p.look)).toEqual(["cncover", "cninner", "cnlist", "cnsummary"]);
    expect(pages[1].texts).toEqual(["01. 국물부터 한 숟가락", "처음엔 그대로", "국물 맛을 먼저 봐요", "팁: 다대기는 반만"]);
    expect(pages[2].texts[0]).toBe("02. 곁들이면 좋은 것");
  });
  it("말하지 않은 숫자: 이름표 줄 · 설명 줄은 빼고, 제목이면 실패 (장 번호 · 개수 1~10 은 허용)", () => {
    const w = {
      chip: "",
      cover: { title: "국밥 맛집", sub: "", tags: [], scene: "" },
      pages: [{ ...blank, kind: "spot" as const, head: "온기 식당", rows: [{ label: "가격" as const, value: "9,000원" }, { label: "Point" as const, value: "국물이 진해요" }] }],
      summary: { title: "", lines: [], save: "" },
      closing: { title: "", cta: "", scene: "" },
    };
    const pages = toPages(w, { category: "food", topic: "국밥", answers: { menu: "순대국밥" }, account: "", total: 4 });
    expect(pages[1].texts).not.toContain("가격 9,000원");
    expect(pages[1].texts).toContain("Point 국물이 진해요");
    expect(() => toPages({ ...w, cover: { ...w.cover, title: "450kcal 국밥" } }, { category: "food", topic: "국밥", answers: {}, account: "", total: 4 })).toThrow(CardNewsError);
    expect(strayNumber("3가지 방법", new Set())).toBe(false);
    expect(strayNumber("8,000원", new Set(numbersIn("국밥 8,000원")))).toBe(false);
  });
});

describe("안쪽 장 수 (시험: 6장 골랐는데 4장)", () => {
  it("전체 - 표지 - 요약(정보 · 비교) - 마무리(계정 또는 여행 · 맛집 · 제품)", async () => {
    const { innerTarget } = await import("./cardNewsWriter");
    expect(innerTarget("travel", 6, "")).toBe(4);
    expect(innerTarget("info", 6, "")).toBe(4);
    expect(innerTarget("info", 6, "@me")).toBe(3);
    expect(innerTarget("compare", 4, "@me")).toBe(1);
  });
});
