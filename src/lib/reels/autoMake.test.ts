import { describe, expect, it } from "vitest";
import { autoEdit, canCaption, needsLook, withSeen } from "./autoMake";
import { emptyBrief, type Brief } from "./brief";
import { planEdits, recommend } from "./planEdits";
import { CENTER_BOX, type Source } from "./source";

const grid = { cols: 2, rows: 2, luma: [60, 60, 60, 60], busy: [0.02, 0.02, 0.02, 0.02] };
const source = (id: string, part: Partial<Source>): Source => ({ id, name: id, kind: "photo", width: 900, height: 1600, length: 0, thumb: "", role: "detail", shows: "", ask: "", say: "", subject: CENTER_BOX, point: CENTER_BOX, grid, tone: "#402020", moments: [], still: false, hasSound: false, ...part });

// 검증용 사례 (값은 이 시험에만 있다)
const brief: Brief = { ...emptyBrief(), shop: "시험 빵집", product: "딸기 케이크", price: "1호 32,000원", until: "12월 20일" };
const whole = source("전체", { role: "whole", width: 1200, height: 797 });
const slice = source("단면", { role: "inside", height: 1129, say: "속에도 딸기가 한 줄." });
const hand = source("손", { role: "action" });

describe("자동으로 만들기", () => {
  it("분석한 자료와 설명을 적은 자료는 다시 분석하지 않는다", () => {
    expect(needsLook(source("새 자료", {}))).toBe(true);
    expect(needsLook(source("분석함", { looked: "2026-12-18T00:00:00.000Z" }))).toBe(false);
    expect(needsLook(source("적음", { shows: "완성된 케이크" }))).toBe(false);
  });

  it("분석 결과는 그 자료에만 적고 분석한 때를 남긴다", () => {
    const at = "2026-12-18T01:00:00.000Z";
    const next = withSeen([whole, hand], [{ id: "손", role: "action", shows: "딸기 올리는 손", ask: "", say: "", subject: CENTER_BOX, point: CENTER_BOX, reveal: null }], at);
    expect(next[0]).toBe(whole);
    expect(next[1]).toMatchObject({ shows: "딸기 올리는 손", looked: at });
  });

  it("추천안을 편집에 놓고 두 안을 그대로 남긴다", () => {
    const { plans, edit } = autoEdit({ brief, sources: [hand, slice, whole] });
    const made = planEdits({ brief, sources: [hand, slice, whole] });
    expect(plans.map((p) => p.id)).toEqual(made.plans.map((p) => p.id));
    expect(edit?.id).toBe(recommend(made));
  });

  it("뺀 자료는 쓰지 않는다", () => {
    const { edit } = autoEdit({ brief, sources: [hand, slice, { ...whole, off: true }] });
    expect(edit?.cuts.some((c) => c.source === "전체")).toBe(false);
  });

  it("상품명이나 가격이 없으면 편집안을 만들지 않는다", () => {
    const bare = { ...brief, product: "", price: "" };
    expect(canCaption(bare)).toBe(false);
    expect(autoEdit({ brief: bare, sources: [hand, slice, whole] })).toEqual({ plans: [], edit: null });
  });
});
