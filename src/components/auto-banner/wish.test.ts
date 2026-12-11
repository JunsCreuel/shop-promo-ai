import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { addWish, wantsDrawing, wishLooks, wishSpans, withoutWish } from "./wish";
import { wishLine, wishScene } from "@/lib/auto/wishDraw";
import { photoPrompt } from "@/lib/auto/photoFirst";

describe('디자인 요청 (2026-12-04 대표 "요청한 디자인이 출력되게")', () => {
  it("글에 있는 디자인 말만 떼고, 가격 · 날짜가 든 말은 떼지 않는다", () => {
    const text = "김치찌개 8000원 할인 포스터, 검은 배경에 금색 글씨로 고급스럽게 만들어 줘";
    expect(
      wishSpans(["검은 배경에 금색 글씨로 고급스럽게", "파란 배경", "8000원 할인 포스터"], text),
    ).toEqual(["검은 배경에 금색 글씨로 고급스럽게"]);
    expect(wishSpans(["검은 배경", "금색 글씨"], text)).toEqual([
      "검은 배경에 금색 글씨로 고급스럽게",
    ]);
    expect(wishSpans(["90년대 느낌으로"], "90년대 느낌으로 해 줘")).toEqual(["90년대 느낌으로"]);
  });

  it("뗀 나머지가 홍보 내용이고, 디자인 말뿐이면 빈 글", () => {
    expect(
      withoutWish("김치찌개 8000원 할인 포스터, 검은 배경에 금색 글씨로 만들어 줘", [
        "검은 배경에 금색 글씨로",
      ]),
    ).toBe("김치찌개 8000원 할인 포스터, 만들어 줘");
    expect(withoutWish("검은 배경에 금색 글씨로 해 주세요.", ["검은 배경에 금색 글씨로"])).toBe("");
    expect(withoutWish("배경은 파란색으로 하고 바로 만들어 줘", ["배경은 파란색으로 하고"])).toBe(
      "",
    );
    expect(withoutWish("온기국밥이고 배경은 파란색으로", ["배경은 파란색으로"])).toBe(
      "온기국밥이고",
    );
  });

  it("새 요청은 뒤에 붙고 넘치면 오래된 것부터 빠진다", () => {
    expect(addWish("검은 배경", "흰 배경")).toBe(
      ["검은 배경", "흰 배경"].join(String.fromCharCode(10)),
    );
    expect(addWish("흰 배경", "흰 배경")).toBe("흰 배경");
    expect(addWish("가".repeat(150), "나".repeat(100))).toBe("나".repeat(100));
  });

  it("말한 느낌에 맞는 디자인을 그 업종에서 고른다", () => {
    expect(wishLooks("빈티지 느낌으로", "cafe")[0]).toBe("retro");
    expect(wishLooks("밝은 배경으로 고급스럽게", "food")).not.toContain("darktable");
    expect(wishLooks("가격을 크게", "food")).toEqual([]);
    expect(wantsDrawing("일러스트로 그려 줘")).toBe(true);
  });

  it("그림 지시에는 부탁으로만 들어가고, 없으면 아무것도 넣지 않는다", () => {
    expect(wishLine("", false)).toBe("");
    expect(wishLine('검은 배경 "금색"', false)).toContain("\"검은 배경 '금색'\"");
    expect(wishScene("")).toBe("");
    expect(photoPrompt("food", "김치찌개", 0, null, "흰 배경")).toContain("흰 배경");
  });
});
