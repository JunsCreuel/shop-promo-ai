import { describe, expect, it } from "vitest";
import { actionable } from "./resultPlan";
import { nextOffer } from "./nextOffer";

const poster = {
  sizeId: "a2",
  aspect: "3:4",
  sizes: ["1:1", "4:5", "16:9", "9:16"],
  canMore: true,
  off: [],
};

describe("nextOffer — 추가 구매 제안 (2026-12-03)", () => {
  it("포스터는 인쇄용 → 인스타 크기 → 다른 시안 순서로 하나씩", () => {
    expect(nextOffer(poster)).toMatchObject({ kind: "print" });
    expect(nextOffer({ ...poster, off: ["print"] })).toMatchObject({ kind: "size", size: "4:5" });
    expect(nextOffer({ ...poster, off: ["print", "size"] })).toMatchObject({ kind: "more" });
    expect(nextOffer({ ...poster, off: ["print", "size", "more"] })).toBeNull();
  });
  it("온라인 홍보물에는 인쇄용을 권하지 않고, 인스타 피드는 스토리 크기를 권한다", () => {
    expect(nextOffer({ ...poster, sizeId: "sns", aspect: "1:1" })).toMatchObject({
      kind: "size",
      size: "9:16",
    });
    expect(nextOffer({ ...poster, sizeId: "web", aspect: "16:9" })).toMatchObject({
      kind: "size",
      size: "4:5",
    });
  });
  it("이미 만든 크기 · 만들 수 없는 것은 권하지 않는다", () => {
    expect(
      nextOffer({ ...poster, sizeId: "sns", aspect: "4:5", sizes: ["1:1"], canMore: false }),
    ).toBeNull();
    expect(
      nextOffer({ ...poster, sizeId: "web", aspect: "16:9", sizes: [], canMore: true }),
    ).toMatchObject({ kind: "more" });
  });
  it("권하는 것은 모두 버튼으로 할 수 있는 일이다", () => {
    for (const off of [[], ["print"], ["print", "size"]] as const)
      expect(actionable(nextOffer({ ...poster, off: [...off] })!)).toBe(true);
  });
});
