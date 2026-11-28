import { describe, expect, it } from "vitest";
import { NO_PICK, canBeBg, keepDone, mergePair, tasteOf, toggleRole } from "./mergePick";

// P-024 두 시안 합치기 고르기
describe("mergePick", () => {
  it("서로 다른 두 시안에서 하나씩 고르면 합치기", () => {
    const p = toggleRole(toggleRole(NO_PICK, "bg", 0), "text", 1);
    expect(mergePair(p)).toEqual({ bg: 0, text: 1 });
    expect(tasteOf(p)).toBeNull();
  });

  it("같은 칩을 다시 누르면 꺼짐", () => {
    expect(toggleRole(toggleRole(NO_PICK, "bg", 0), "bg", 0)).toEqual(NO_PICK);
  });

  it("같은 시안에 배경 · 글자 둘 다는 안 됨 — 다른 쪽은 비워짐", () => {
    const p = toggleRole(toggleRole(NO_PICK, "bg", 0), "text", 0);
    expect(p).toEqual({ bg: null, text: 0 });
    expect(mergePair(p)).toBeNull();
  });

  it("다른 시안을 누르면 그 역할이 옮겨감", () => {
    expect(toggleRole({ bg: 0, text: 1 }, "bg", 2)).toEqual({ bg: 2, text: 1 });
  });

  it("한쪽만 고르면 그 취향", () => {
    expect(tasteOf({ bg: 1, text: null })).toEqual({ slot: 1, keep: "bg" });
    expect(tasteOf({ bg: null, text: 0 })).toEqual({ slot: 0, keep: "text" });
    expect(tasteOf(NO_PICK)).toBeNull();
  });

  it("완성 칸이 아니게 된 고르기는 비움", () => {
    expect(keepDone({ bg: 0, text: 1 }, (i) => i !== 1)).toEqual({ bg: 0, text: null });
  });

  it("배경은 서버가 받는 사진 디자인만", () => {
    expect(canBeBg("bleed")).toBe(true);
    expect(canBeBg("darktable")).toBe(true);
    expect(canBeBg("studio")).toBe(false);
    expect(canBeBg("free")).toBe(false);
  });
});
