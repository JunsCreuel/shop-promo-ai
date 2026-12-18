import { describe, expect, it } from "vitest";
import { autoEdit } from "./autoMake";
import { briefPost, emptyBrief, type Brief } from "./brief";
import { editSeconds, type EditPlan } from "./edit";
import { fitLength } from "./length";
import { refreshWords } from "./planEdits";
import { CENTER_BOX, type Source } from "./source";

const grid = { cols: 2, rows: 2, luma: [60, 60, 60, 60], busy: [0.02, 0.02, 0.02, 0.02] };
const video = (id: string, part: Partial<Source>): Source => ({ id, name: id, kind: "video", width: 1080, height: 1920, length: 6, thumb: "", role: "detail", shows: "", ask: "", say: "", subject: CENTER_BOX, point: CENTER_BOX, grid, tone: "#402020", moments: [], still: false, hasSound: true, ...part });
// 반으로 가르는 영상 · 크림 바르는 영상 · 커피 옆 접시 영상
const cut = video("cut", { role: "action", shows: "베이글을 반으로 가르는 손", length: 5, moments: [{ at: 1.2, kind: "reveal", note: "" }] });
const spread = video("spread", { role: "action", shows: "칼끝으로 크림을 바르는 손", length: 6 });
const coffee = video("coffee", { role: "whole", shows: "커피 옆 접시에 놓인 베이글", length: 8 });
const sources = [spread, coffee, cut];
const brief: Brief = { ...emptyBrief(), industry: "cafe", goal: "news", shop: "모루 베이커리", product: "쪽파 크림치즈 베이글", price: "6,500원", show: "post" };
const words = (e: EditPlan) => [...e.cuts.flatMap((c) => c.texts.map((t) => t.text)), ...(e.lines ?? []).map((l) => l.text)].join(" ");

describe("가격 · 기간 노출", () => {
  const made = autoEdit({ brief, sources, focus: "반으로 가르는 순간부터 시작해 줘", seconds: 10 });
  it("게시글에만 두면 두 안 모두 영상 자막에 가격이 없고 게시글에만 있다", () => {
    expect(made.edit).not.toBeNull();
    for (const e of made.plans) expect(words(e)).not.toContain("6,500");
    expect(briefPost(brief)).toContain("6,500원");
  });
  it("영상에만 두면 게시글에서 빠진다", () => {
    expect(briefPost({ ...brief, show: "video" })).not.toContain("6,500");
    expect(words(autoEdit({ brief: { ...brief, show: "video" }, sources }).edit!)).toContain("6,500원");
  });
  it("정하지 않은 예전 작업은 영상과 게시글 모두", () => {
    const old = { ...brief, show: undefined };
    expect(briefPost(old)).toContain("6,500원");
    expect(words(autoEdit({ brief: old, sources }).edit!)).toContain("6,500원");
  });
  it("가격과 기간 없이도 만든다", () => {
    expect(autoEdit({ brief: { ...brief, price: "", show: "none" }, sources }).edit).not.toBeNull();
  });
  it("다듬던 편집에서 게시글 전용으로 바꾸면 가격 자막만 빠지고 장면은 그대로", () => {
    const both = autoEdit({ brief: { ...brief, show: "both" }, sources }).edit!;
    expect(words(both)).toContain("6,500원");
    const next = refreshWords(both, brief);
    expect(words(next)).not.toContain("6,500");
    expect(next.cuts.map((c) => [c.source, c.from, c.seconds])).toEqual(both.cuts.map((c) => [c.source, c.from, c.seconds]));
  });
});

describe("먼저 보일 장면과 길이", () => {
  const made = autoEdit({ brief, sources, focus: "반으로 가르는 순간부터 시작해 줘", seconds: 10 });
  it("추천안은 가르는 영상으로 시작한다", () => {
    expect(made.edit!.cuts[0].source).toBe("cut");
  });
  it("10초에 맞추되 같은 원본 구간을 되풀이하지 않는다", () => {
    const e = made.edit!;
    const total = editSeconds(e);
    if (e.notes.some((n) => n.startsWith("원본 부족"))) expect(total).toBeLessThan(10);
    else expect(Math.abs(total - 10)).toBeLessThanOrEqual(0.25);
    for (const c of e.cuts) for (const o of e.cuts) if (c !== o && c.source === o.source && !c.again && !o.again) expect(c.from + c.seconds <= o.from + 0.05 || o.from + o.seconds <= c.from + 0.05).toBe(true);
  });
  it("원본이 모자라면 늘리지 못한 만큼 짧게 두고 알린다", () => {
    const one = video("one", { role: "inside", length: 2.5 });
    const e = autoEdit({ brief, sources: [one], seconds: 30 }).edit!;
    expect(editSeconds(e)).toBeLessThan(30);
    expect(e.notes.some((n) => n.startsWith("원본 부족"))).toBe(true);
  });
  it("줄일 때는 자막 읽는 시간 아래로 줄이지 않는다", () => {
    const long = autoEdit({ brief: { ...brief, show: "both" }, sources }).edit!;
    const { edit } = fitLength(long, 3, sources);
    for (const c of edit.cuts) if (c.texts.length) expect(c.seconds).toBeGreaterThanOrEqual(0.8);
  });
});
