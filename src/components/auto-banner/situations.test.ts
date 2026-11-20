import { describe, expect, it } from "vitest";
import { INDUSTRIES } from "./brief";
import { CUSTOMER_LOOKS, slotLooks } from "./fullEngine";
import { SITUATIONS, situationById, situationsFor } from "./situations";

/** 상황 목록 (docs/agents/situations.md, 2026-11-20 사용자 확정) */
describe("상황 목록", () => {
  it("업종마다 상황 4~6개 (기타는 예전 묶음 + 사람 소개 + 안내문)", () => {
    for (const { id } of INDUSTRIES) {
      const n = situationsFor(id).length;
      if (id === "etc") expect(n).toBeGreaterThanOrEqual(6);
      else {
        expect(n, id).toBeGreaterThanOrEqual(4);
        expect(n, id).toBeLessThanOrEqual(6);
      }
    }
  });

  it("id 가 겹치지 않고, 상황마다 서로 다른 지금 디자인 4가지", () => {
    const ids = SITUATIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SITUATIONS) {
      expect(s.looks, s.id).toHaveLength(4);
      expect(new Set(s.looks).size, s.id).toBe(4);
      for (const l of s.looks) expect(CUSTOMER_LOOKS as readonly string[], s.id).toContain(l);
    }
  });

  it("사람 소개는 사진 필수", () => {
    const people = SITUATIONS.filter((s) => s.hero === "person");
    expect(people.length).toBeGreaterThan(0);
    for (const s of people) expect(s.photoRequired, s.id).toBe(true);
  });

  it("법에 걸릴 수 있는 상황은 없다 (약·주류·병원 할인)", () => {
    for (const s of SITUATIONS) expect(s.label, s.id).not.toMatch(/의약|나온 약|주류|맥주|소주|와인/);
    const clinic = situationsFor("clinic");
    for (const s of clinic) {
      expect(s.hero, s.id).not.toBe("number");
      expect(s.label, s.id).not.toMatch(/할인|이벤트|무료/);
      expect(s.noMood, s.id).toBe(true);
    }
  });

  it("모르는 id 는 없음, 업종과 상황이 맞지 않아도 id 로 찾는다", () => {
    expect(situationById("nope")).toBeUndefined();
    const first = situationsFor("hair")[0];
    expect(situationById(first.id)).toBe(first);
  });
});

describe("디자인을 안 고르면 상황에 어울리는 디자인", () => {
  const perm = situationsFor("hair").find((s) => s.hero === "number")!;
  it("4장 = 상황 디자인 4가지, 무료 체험 2장 = 앞 둘", () => {
    expect(slotLooks([], 4, perm)).toEqual([...perm.looks]);
    expect(slotLooks([], 2, perm)).toEqual(perm.looks.slice(0, 2));
  });
  it("고른 디자인이 있으면 그것이 먼저", () => {
    expect(slotLooks(["minimal"], 2, perm)).toEqual(["minimal", "minimal"]);
  });
});
