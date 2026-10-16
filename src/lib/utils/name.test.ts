import { describe, expect, it } from "vitest";
import { ownerTitle } from "./name";

describe("ownerTitle", () => {
  it("이름 뒤에 원장님을 붙인다", () => {
    expect(ownerTitle("박지은")).toBe("박지은 원장님");
  });
  it("이름이 이미 원장(님)으로 끝나면 겹치지 않게 한다", () => {
    expect(ownerTitle("박원장")).toBe("박원장님");
    expect(ownerTitle("박원장님")).toBe("박원장님");
  });
  it("이름이 없으면 원장님", () => {
    expect(ownerTitle("")).toBe("원장님");
    expect(ownerTitle("  ")).toBe("원장님");
    expect(ownerTitle(null)).toBe("원장님");
  });
});
