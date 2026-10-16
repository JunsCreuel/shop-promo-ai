import { describe, expect, it } from "vitest";
import { normalizeSlug, validateSlug } from "./slugs";

describe("normalizeSlug", () => {
  it("소문자·하이픈으로 다듬는다", () => {
    expect(normalizeSlug("  Yeppeo Skin_Care! ")).toBe("yeppeo-skin-care");
    expect(normalizeSlug("--a--b--")).toBe("a-b");
    expect(normalizeSlug("예시 피부관리실")).toBe("");
  });
  it("40자를 넘으면 자른다", () => {
    expect(normalizeSlug("a".repeat(50))).toHaveLength(40);
  });
});

describe("validateSlug", () => {
  it("규칙에 맞으면 ok", () => {
    expect(validateSlug("example-skin")).toEqual({ ok: true });
  });
  it("짧거나 규칙에 안 맞으면 이유를 알려 준다", () => {
    expect(validateSlug("ab").ok).toBe(false);
    expect(validateSlug("-abc").ok).toBe(false);
    expect(validateSlug("Abc").ok).toBe(false);
  });
  it("서비스 경로와 겹치면 안 된다", () => {
    expect(validateSlug("admin").ok).toBe(false);
  });
});
