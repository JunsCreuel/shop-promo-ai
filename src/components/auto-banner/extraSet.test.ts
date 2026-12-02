import { describe, expect, it } from "vitest";
import { extraSetLooks, SET_SIZE } from "./extraSet";
import { lookChoices } from "./fullEngine";
import { webChoices } from "./agent/webFlow";

describe("extraSetLooks", () => {
  it("아직 안 쓴 디자인 2개를 고른다", () => {
    const pool = lookChoices("food", undefined, "a2");
    const used = pool.slice(0, 4);
    const next = extraSetLooks({ industry: "food", sizeId: "a2" }, used);
    expect(next).toHaveLength(SET_SIZE);
    for (const l of next) expect(used).not.toContain(l);
    expect(new Set(next).size).toBe(SET_SIZE);
  });

  it("다 썼으면 쓴 디자인을 다시 쓴다", () => {
    const pool = lookChoices("cafe", undefined, "a2");
    const next = extraSetLooks({ industry: "cafe", sizeId: "a2" }, pool);
    expect(next).toHaveLength(SET_SIZE);
    for (const l of next) expect(pool).toContain(l);
  });

  it("웹배너는 웹배너 틀에서 고른다", () => {
    const next = extraSetLooks({ industry: "", sizeId: "web" }, []);
    expect(next).toHaveLength(SET_SIZE);
    for (const l of next) expect(webChoices(undefined)).toContain(l);
  });
});
