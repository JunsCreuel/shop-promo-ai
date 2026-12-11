import { describe, expect, it, vi } from "vitest";
import { briefLooks, lookChoices } from "@/components/auto-banner/fullEngine";
import { isTasteLook, likedLook, tasteLooks, tasteRows } from "./tasteLooks";
import {
  TASTE_IDS,
  addTastes,
  checkTastes,
  readTaste,
  tasteLabel,
  tasteOpen,
  type ShopTaste,
} from "./tastes";
import { tasteGround, tasteLine } from "./tasteDraw";

vi.mock("server-only", () => ({}));

describe("가게 취향: 남기기", () => {
  it("손님 말에 없는 취향은 남기지 않는다", () => {
    expect(checkTastes(["bg-light"], "배경이 너무 어두워요")).toEqual(["bg-light"]);
    expect(checkTastes(["no-red", "vivid"], "빨간색은 싫어요")).toEqual(["no-red"]);
    expect(checkTastes(["bg-light", "모름"], "가격을 9,500원으로 바꿔 주세요")).toEqual([]);
  });
  it("반대되는 취향은 새 것이 이긴다", () => {
    expect(addTastes(["bg-dark", "type-big"], ["bg-light"])).toEqual(["type-big", "bg-light"]);
    expect(addTastes(["like-red"], ["no-red"])).toEqual(["no-red"]);
    expect(addTastes(["like-red", "no-blue"], ["like-green"])).toEqual(["no-blue", "like-green"]);
    expect(addTastes(["bg-light"], ["like-black"])).toEqual(["like-black"]);
    expect(addTastes(["bg-light"], ["bg-light"])).toEqual(["bg-light"]);
  });
  it("저장된 값에서 모르는 것은 버린다", () => {
    expect(readTaste({ picks: ["bg-light", "x"], look: "wbside" }, isTasteLook)).toEqual({
      picks: ["bg-light"],
      look: null,
    });
    expect(readTaste(undefined, isTasteLook)).toEqual({ picks: [], look: null });
  });
  it("손님에게는 공고한 날부터, 관리자는 바로", () => {
    expect(tasteOpen("owner", new Date("2026-12-10T23:59:00+09:00"))).toBe(false);
    expect(tasteOpen("owner", new Date("2026-12-11T00:00:00+09:00"))).toBe(true);
    expect(tasteOpen("manager", new Date("2026-12-04T00:00:00+09:00"))).toBe(true);
  });
});

describe("가게 취향: 다음 홍보물에 반영", () => {
  it("그리는 말에는 한글이 없다 (그림에 글자로 찍히지 않게)", () => {
    for (const id of TASTE_IDS) {
      expect(tasteLabel(id), id).not.toBe("");
      expect(tasteLine([id]), id).not.toMatch(/[가-힣]|undefined/);
    }
    expect(tasteLine([])).toBe("");
    expect(tasteGround(["bg-light"])).toBe("light");
    expect(tasteGround(["warm"])).toBeNull();
  });

  const choices = lookChoices("food", undefined, "a2");
  const base = briefLooks([], 4, "food", undefined, "a2");
  const taste = (t: Partial<ShopTaste>): ShopTaste => ({ picks: [], look: null, ...t });
  it("첫 시안은 지난번 받은 디자인, 나머지는 추천", () => {
    const out = tasteLooks(base, taste({ look: "retro" }), { chosen: [], choices });
    expect(out[0]).toBe("retro");
    expect(out).toHaveLength(base.length);
    expect(out[1]).toBe(base[0]);
    expect(new Set(out).size).toBe(out.length);
  });
  it("직접 고른 디자인이 있거나 · 안내 글에 안 맞거나 · 그 업종에 없는 디자인이면 쓰지 않는다", () => {
    expect(likedLook(taste({ look: "retro" }), { chosen: ["block"], choices })).toBeNull();
    const notice = { hero: "info", looks: ["minimal", "block", "annotate", "callout"] } as const;
    expect(
      likedLook(taste({ look: "retro" }), { chosen: [], choices, situation: notice }),
    ).toBeNull();
    expect(likedLook(taste({ look: "block" }), { chosen: [], choices, situation: notice })).toBe(
      "block",
    );
    expect(likedLook(taste({ look: "promohero" }), { chosen: [], choices })).toBeNull();
  });
  it("밝은 배경을 좋아하면 어두운 디자인을 추천으로 그리지 않는다 (직접 고르면 그대로)", () => {
    expect(base).toContain("darktable");
    expect(tasteLooks(base, taste({ picks: ["bg-light"] }), { chosen: [], choices })).not.toContain(
      "darktable",
    );
    expect(
      tasteLooks(["darktable", "block"], taste({ picks: ["bg-light"] }), {
        chosen: ["darktable"],
        choices,
      }),
    ).toEqual(["darktable", "block"]);
  });
  it("화면 줄", () => {
    expect(
      tasteRows(taste({ picks: ["bg-light"], look: "retro" }), () => "레트로").map((r) => r.label),
    ).toEqual(["밝은 배경", "레트로 디자인"]);
  });
});
