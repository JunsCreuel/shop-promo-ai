import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HERO_TEXT_MAX, clearPrompt, peekPrompt, setHeroText, setPrompt } from "./promptStore";
import { DEFAULT_OPTIONS } from "./options";

/** 첫 화면 입력창의 글이 로그인을 거쳐도 주문서 "알릴 내용"까지 가는지 (탭 보관함) */
function fakeStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    size: () => m.size,
  };
}

describe("첫 화면 글 넘기기", () => {
  let store: ReturnType<typeof fakeStore>;
  beforeEach(() => {
    store = fakeStore();
    vi.stubGlobal("sessionStorage", store);
  });
  afterEach(() => {
    clearPrompt();
    vi.unstubAllGlobals();
  });

  it("맡긴 글은 주문서에서 '바로 만들지 않는' 글로 읽힌다", () => {
    setHeroText("  해운대 피부관리실, 가을 이벤트 첫 방문 20%  ");
    expect(peekPrompt()).toEqual({
      text: "해운대 피부관리실, 가을 이벤트 첫 방문 20%",
      photos: [],
      opt: DEFAULT_OPTIONS,
      touched: [],
      go: false,
    });
  });

  it("빈 글을 맡기면 예전 글이 지워진다", () => {
    setHeroText("가을 이벤트");
    setHeroText("   ");
    expect(peekPrompt()).toBeNull();
  });

  it("한 번 읽고 지우면 다시 나오지 않는다", () => {
    setHeroText("가을 이벤트");
    clearPrompt();
    expect(peekPrompt()).toBeNull();
    expect(store.size()).toBe(0);
  });

  it("주문서 칸 한도보다 긴 글은 잘라서 맡긴다", () => {
    setHeroText("가".repeat(HERO_TEXT_MAX + 50));
    expect(peekPrompt()?.text).toHaveLength(HERO_TEXT_MAX);
  });

  it("같은 화면에서 맡긴 것(메모리)이 있으면 그것이 먼저다", () => {
    setHeroText("탭 보관함 글");
    setPrompt({ text: "메모리 글", photos: [], opt: DEFAULT_OPTIONS, touched: [], go: true });
    expect(peekPrompt()?.text).toBe("메모리 글");
  });

  it("탭 보관함이 막혀 있어도 오류 없이 글 없이 간다", () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => setHeroText("가을 이벤트")).not.toThrow();
    expect(peekPrompt()).toBeNull();
    expect(() => clearPrompt()).not.toThrow();
  });
});
