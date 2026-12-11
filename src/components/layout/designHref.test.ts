import { describe, expect, it } from "vitest";
import { designHref } from "./designHref";

// P-016 구조 3 (2026-11-28 대표 제보 "어떤 건 수정 화면, 어떤 건 결과 화면으로 섞여 열린다"): 종류와 상관없이 디자인 화면 하나
describe("designHref", () => {
  it("새 홍보물 · 예전 엔진 · 수정 화면 디자인 모두 /designs/{id}", () => {
    for (const mode of ["full", "style", "shop", "editor", ""])
      expect(designHref({ id: "abc123", mode })).toBe("/designs/abc123");
  });
  it("카드뉴스 · 블로그 글은 예전 화면", () => {
    expect(designHref({ id: "abc123", mode: "cards" })).toBe("/create/cards?d=abc123");
    expect(designHref({ id: "abc123", mode: "blog" })).toBe("/create/blog?d=abc123");
  });
});
