import { describe, expect, it } from "vitest";
import { cleanClient, clientWish } from "./clients";

describe("clients", () => {
  it("cleans and limits fields", () => {
    const c = cleanClient({ name: "  모모카페 ", phone: 3 as unknown as string, colors: "x".repeat(100) });
    expect(c.name).toBe("모모카페");
    expect(c.phone).toBe("");
    expect(c.colors.length).toBe(60);
  });
  it("builds wish from colors and tone", () => {
    expect(clientWish({ colors: "남색, 크림", tone: "단정하게" })).toBe("대표 색 남색, 크림, 느낌 단정하게");
    expect(clientWish({ colors: "", tone: "" })).toBe("");
  });
});
