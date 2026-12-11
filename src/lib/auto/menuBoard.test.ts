import { describe, expect, it } from "vitest";
import {
  MENU_MAX,
  menuPrompt,
  menuStyles,
  menuTexts,
  menuProblems,
  signatureItems,
  type MenuBoardInput,
} from "./menuBoard";

const food: MenuBoardInput = {
  kind: "food",
  shop: "한솥 국밥",
  title: "차림표",
  items: [
    { cat: "식사", name: "돼지국밥", price: "9,000원" },
    { cat: "식사", name: "순대국밥", price: "9,000원", desc: "직접 만든 순대" },
    { cat: "안주", name: "수육 (중)", price: "25,000원" },
  ],
};
const cafe: MenuBoardInput = {
  kind: "cafe",
  shop: "오후 세시",
  title: "MENU",
  signature: "생딸기 라떼",
  items: [
    { cat: "COFFEE", name: "아메리카노", price: "4,500원" },
    { cat: "NON-COFFEE", name: "생딸기 라떼", price: "6,500원" },
  ],
};

describe("메뉴판 (2026-11-20 사용자 답: 음식점 = 글 목록만 · 카페 = 분류별 목록 + 시그니처 사진 1 · 20개 · AI 통째로 + 글자 검사)", () => {
  it("넣을 글 = 가게 이름 · 분류(한 번씩) · 메뉴 이름 · 설명 · 가격", () => {
    const t = menuTexts(food);
    expect(t).toContain("한솥 국밥");
    expect(t.filter((x) => x === "식사")).toHaveLength(1);
    expect(t).toEqual(
      expect.arrayContaining([
        "돼지국밥",
        "순대국밥",
        "직접 만든 순대",
        "수육 (중)",
        "25,000원",
        "9,000원",
      ]),
    );
  });
  it("20개까지만", () => {
    expect(MENU_MAX).toBe(20);
    const many = {
      ...food,
      items: Array.from({ length: 25 }, (_, i) => ({ name: `메뉴${i}`, price: "1,000원" })),
    };
    expect(menuTexts(many).filter((x) => x.startsWith("메뉴"))).toHaveLength(20);
  });
  it("음식점은 음식 사진·그림 금지, 카페는 시그니처 사진 하나", () => {
    expect(menuPrompt(food, "2:3")).toMatch(/No photos/);
    const c = menuPrompt(cafe, "2:3");
    expect(c).toMatch(/exactly one/i);
    expect(c).toContain("생딸기 라떼");
  });
  it("지시문에 메뉴 줄이 순서대로, 분류 아래에", () => {
    const p = menuPrompt(food, "2:3");
    expect(p.indexOf("돼지국밥")).toBeLessThan(p.indexOf("수육 (중)"));
    expect(p.indexOf('Category heading "식사"')).toBeLessThan(p.indexOf("돼지국밥"));
    expect(p).not.toMatch(/\[식사\]/);
    expect(p).toMatch(/no table, wood/);
  });
  it("검사: 메뉴 이름이 빠지거나 두 번 나오면, 가격 수가 모자라면 틀림", () => {
    const ok = [
      "한솥 국밥",
      "차림표",
      "식사",
      "돼지국밥 9,000원",
      "순대국밥 9,000원",
      "직접 만든 순대",
      "안주",
      "수육 (중) 25,000원",
    ];
    expect(menuProblems(food, ok)).toEqual([]);
    expect(
      menuProblems(
        food,
        ok.filter((l) => !l.startsWith("수육")),
      ),
    ).not.toEqual([]);
    expect(menuProblems(food, [...ok, "돼지국밥"])).not.toEqual([]);
    expect(
      menuProblems(
        food,
        ok.map((l) => l.replace("순대국밥 9,000원", "순대국밥")),
      ),
    ).not.toEqual([]);
  });
});

describe("카페 grid 짜임 (2026-11-20 레퍼런스의 짜임만: 대표 메뉴 사진 줄 + 두 단 + 아래 안내 줄)", () => {
  const grid: MenuBoardInput = {
    ...cafe,
    style: "grid",
    signatures: ["생딸기 라떼", "없는 메뉴"],
    footer: [
      { label: "단체 주문", value: "02-555-1234" },
      { label: "", value: "빈 칸" },
    ],
    items: [...cafe.items, { cat: "SIGNATURE", name: "흑임자 라떼", price: "6,000원" }],
  };
  it("대표 메뉴는 메뉴 목록에 있는 이름만, 사진 줄에만 나온다", () => {
    expect(signatureItems(grid).map((i) => i.name)).toEqual(["생딸기 라떼"]);
    const p = menuPrompt(grid, "2:3");
    expect(p).toMatch(/signature row of 1 items/);
    expect(p).toMatch(/two columns/);
    expect(p.split("생딸기 라떼").length - 1).toBe(1);
  });
  it("아래 안내 줄은 이름·값이 둘 다 있는 것만, 넣을 글에도 들어간다", () => {
    expect(menuTexts(grid)).toEqual(expect.arrayContaining(["단체 주문", "02-555-1234"]));
    expect(menuTexts(grid)).not.toContain("빈 칸");
    expect(menuPrompt(grid, "2:3")).toMatch(/info block/);
  });
  it("대표 메뉴만 든 분류는 머리글이 목록에 안 나온다", () => {
    const g2 = { ...grid, signatures: ["흑임자 라떼"] };
    expect(menuTexts(g2)).not.toContain("SIGNATURE");
  });
  it("list 짜임(기본)은 대표 메뉴 줄이 없다", () => {
    expect(signatureItems({ ...grid, style: "list" })).toEqual([]);
  });
});

describe('한 번에 그리는 장 (서버와 화면 아래 띠 "세로 2:3 · N장"이 같이 씀, 2026-11-27 P-014)', () => {
  it("카페 + 대표 메뉴 = 목록형 + 격자형, 나머지 = 목록형 두 장", () => {
    expect(menuStyles("cafe", true)).toEqual(["list", "grid"]);
    expect(menuStyles("cafe", false)).toEqual(["list", "list"]);
    expect(menuStyles("food", true)).toEqual(["list", "list"]);
  });
});
