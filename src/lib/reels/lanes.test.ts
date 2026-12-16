import { describe, expect, it } from "vitest";
import { levelAt, levelsOf } from "@/components/reels/mixSound";
import { editSeconds, type Cut, type EditPlan, type Over, type Sound } from "./edit";
import { beyond, blockedBy, captionsOf, detachSound, dropCut, freeCaption, heardIn, lackOf, placeCaption, retie, setLine, setOver, shownAt, splitCut, startOf, swapShot, tieCaption, trimCut, type Shot } from "./lanes";
import { refreshWords } from "./planEdits";
import { emptyBrief } from "./brief";

const FRAME = 1 / 30;
const frame = { view: "fill" as const, x: 0.5, y: 0.5, zoom: 1 };
const text = (one: string) => ({ text: one, size: "mid" as const, place: "bottom" as const, look: "shade" as const, ink: "light" as const, from: 0, to: null });
const cut = (id: string, source: string, from: number, seconds: number, part: Partial<Cut> = {}): Cut => ({ id, source, from, seconds, frame, motion: "none", texts: [], volume: 1, reason: "", next: "", ...part });
// 3 · 2 · 2초 세 장면, 2.5~5.5초 자막 한 줄, 두 번째 장면을 덮는 화면
const line = { id: "l", ...text("예약 안내"), from: undefined, to: undefined, start: 2.5, seconds: 3 };
const over: Over = { id: "o", source: "단면", from: 1, start: 0.5, seconds: 1, frame, tie: "b" };
const base: EditPlan = {
  id: "e",
  name: "",
  who: "",
  question: "",
  why: "",
  unused: [],
  notes: [],
  cuts: [cut("a", "굽기", 2, 3, { texts: [text("케이크")] }), cut("b", "진열", 1, 2, { texts: [{ ...text("32,000원"), fact: "price" }] }), cut("c", "굽기", 6, 2)],
  lines: [line],
  overs: [over],
};
const LENGTH: Record<string, number> = { 굽기: 10, 진열: 4, 단면: 3, 짧음: 1.2 };
const lengthOf = (s: string) => LENGTH[s] ?? 0;
const hasSound = (s: string) => s !== "단면" && s in LENGTH;
const shot = (part: Partial<Shot> = {}): Shot => ({ source: "단면", from: 0, frame, reason: "", sound: "keep", fit: "hold", ...part });
const heard = (e: EditPlan) => heardIn(e).map((h) => [h.source, h.start, h.from, h.seconds]).sort((x, y) => Number(x[1]) - Number(y[1]));

describe("덮는 화면", () => {
  it("덮는 동안만 화면이 바뀌고 나머지는 장면 그대로다", () => {
    expect([3.4, 3.5, 4.2, 4.5].map((t) => shownAt(base, t)?.source)).toEqual(["진열", "단면", "단면", "진열"]);
    expect(shownAt(base, 4.2)).toMatchObject({ over: "o", from: 1, index: 1 });
    expect(shownAt(base, 4.2)?.local).toBeCloseTo(0.7);
    expect(heard(base)).toEqual([["굽기", 0, 2, 3], ["진열", 3, 1, 2], ["굽기", 5, 6, 2]]);
  });
  it("연결한 것은 장면을 따라가고 고정한 것은 그 시각에 남는다", () => {
    const longer = trimCut(base, "a", "end", 1, "push", lengthOf).edit;
    expect(startOf(longer, over)).toBeCloseTo(4.5);
    const fixed = setOver(base, "o", retie(base, over, false));
    expect(fixed.overs?.[0]).toMatchObject({ start: 3.5, tie: undefined });
    expect(startOf(trimCut(fixed, "a", "end", 1, "push", lengthOf).edit, fixed.overs![0])).toBeCloseTo(3.5);
    expect(longer.lines).toEqual(base.lines);
  });
});

describe("화면 교체", () => {
  it("같은 길이로 바꾸면 그 장면의 화면만 바뀐다", () => {
    const { edit: after, short } = swapShot(base, "b", shot(), lengthOf, hasSound, "s");
    expect(short).toBeNull();
    expect(editSeconds(after)).toBe(editSeconds(base));
    expect([after.cuts[0], after.cuts[2]]).toEqual([base.cuts[0], base.cuts[2]]);
    expect(after.cuts[1].texts).toEqual(base.cuts[1].texts);
    expect([after.lines, after.overs]).toEqual([base.lines, base.overs]);
    expect(heard(after)).toEqual(heard(base));
    expect(blockedBy({ ...base, locks: ["text", "sound", "over"] }, after, hasSound)).toBeNull();
  });
  it("두 번 바꿔도 처음 목소리가 겹치지 않는다", () => {
    const once = swapShot(base, "b", shot(), lengthOf, hasSound, "s").edit;
    const twice = swapShot(once, "b", shot({ source: "굽기", from: 4 }), lengthOf, hasSound, "s2").edit;
    expect(heard(twice)).toEqual(heard(base));
    const fresh = swapShot(twice, "b", shot({ source: "굽기", from: 4, sound: "new" }), lengthOf, hasSound, "s3").edit;
    expect(heard(fresh)[1]).toEqual(["굽기", 3, 4, 2]);
  });
  it("원본이 짧으면 고른 방법대로만 길이가 바뀐다", () => {
    const short = shot({ source: "짧음" });
    expect(lackOf(short, 2, lengthOf)).toBeCloseTo(0.8);
    const seconds = (fit: Shot["fit"]) => swapShot(base, "b", { ...short, fit }, lengthOf, hasSound, "s").edit.cuts.map((c) => c.seconds);
    expect(seconds("hold")).toEqual([3, 2, 2]);
    expect(seconds("push").map((n) => Math.round(n * 10) / 10)).toEqual([3, 1.2, 2]);
    expect(seconds("keep").map((n) => Math.round(n * 10) / 10)).toEqual([3, 1.2, 2.8]);
  });
  it("잠근 줄은 바꾸지 못한다", () => {
    const after = swapShot(base, "b", shot({ sound: "new" }), lengthOf, hasSound, "s").edit;
    expect(blockedBy({ ...base, locks: ["sound"] }, after, hasSound)).toBe("sound");
    expect(blockedBy({ ...base, locks: ["film"] }, after, hasSound)).toBe("film");
  });
});

describe("자르기", () => {
  it("뒤 장면 밀기와 전체 길이 유지가 다르다", () => {
    const push = trimCut(base, "a", "end", -0.5, "push", lengthOf).edit;
    const keep = trimCut(base, "a", "end", -0.5, "keep", lengthOf).edit;
    expect(push.cuts.map((c) => c.seconds)).toEqual([2.5, 2, 2]);
    expect(keep.cuts.map((c) => c.seconds)).toEqual([2.5, 2.5, 2]);
    expect(keep.cuts[1].from).toBeCloseTo(0.5);
  });
  it("한 프레임씩 옮겨도 어긋남이 쌓이지 않는다", () => {
    let e = base;
    for (let i = 0; i < 30; i++) e = trimCut(e, "a", "end", -FRAME, "push", lengthOf).edit;
    expect(e.cuts[0].seconds).toBeCloseTo(2, 9);
    expect(editSeconds(e)).toBeCloseTo(6, 9);
  });
  it("안 되면 된 만큼만 하고 까닭을 준다", () => {
    expect(trimCut(base, "b", "end", 5, "push", lengthOf)).toMatchObject({ short: "장면 2 원본 끝까지 사용" });
    expect(trimCut(base, "c", "end", 1, "keep", lengthOf)).toEqual({ edit: base, short: "마지막 장면, 길이를 채울 뒤 장면 없음" });
    expect(trimCut(base, "a", "end", -5, "push", lengthOf).edit.cuts[0].seconds).toBe(0.5);
  });
  it("앞을 잘라도 덮는 화면은 같은 화면 위에 남는다", () => {
    const e = trimCut(base, "b", "start", 0.2, "push", lengthOf).edit;
    const at = (x: EditPlan) => x.cuts[1].from + startOf(x, x.overs![0]) - 3;
    expect(at(e)).toBeCloseTo(at(base));
  });
});

describe("자막", () => {
  it("장면 밖으로 끌면 시각에 고정되고, 다시 연결할 수 있다", () => {
    const [one] = captionsOf(base);
    const inside = placeCaption(base, one, 1, 2, "x");
    expect(inside.cuts[0].texts[0]).toMatchObject({ from: 1, to: 2 });
    const out = placeCaption(base, one, 2, 4, "x");
    expect(out.cuts[0].texts).toEqual([]);
    expect(out.lines?.[1]).toMatchObject({ id: "x", text: "케이크", start: 2, seconds: 2 });
    expect(tieCaption(out, "x").cuts[0].texts[0]).toMatchObject({ text: "케이크", from: 2, to: null });
    expect(freeCaption(base, one, "x").lines?.[1]).toMatchObject({ start: 0, seconds: 3 });
  });
  it("가격을 고치면 글만 바뀌고, 자막 줄을 잠그면 그대로다", () => {
    const next = { ...emptyBrief(), price: "35,000원" };
    const after = refreshWords(base, next);
    expect(after.cuts[1].texts[0].text).toBe("35,000원");
    expect(after.cuts.map((c) => [c.source, c.from, c.seconds])).toEqual(base.cuts.map((c) => [c.source, c.from, c.seconds]));
    const held: EditPlan = { ...base, locks: ["text"] };
    expect(refreshWords(held, next)).toBe(held);
  });
});

describe("나누기 · 빼기 · 소리", () => {
  it("나눠도 보이고 들리는 것이 같다", () => {
    const start = swapShot(base, "b", shot(), lengthOf, hasSound, "s").edit;
    let n = 0;
    const e = splitCut(start, 4, () => true, () => `n${n++}`)!;
    for (const t of [3, 3.4, 3.6, 3.99, 4, 4.2, 4.6, 5.1]) {
      const [x, y] = [shownAt(start, t)!, shownAt(e, t)!];
      expect([y.source, Math.round((y.from + y.local) * 100)]).toEqual([x.source, Math.round((x.from + x.local) * 100)]);
    }
    expect(heard(e).reduce((sum, h) => sum + Number(h[3]), 0)).toBeCloseTo(7);
  });
  it("장면을 빼면 연결한 것만 같이 빠진다", () => {
    const e = dropCut(base, "b");
    expect([e.overs, e.lines?.length]).toEqual([[], 1]);
    expect(beyond(dropCut(e, "c")).map((b) => b.id)).toEqual(["l"]);
  });
  it("화면과 소리를 떼어도 들리는 것은 같고, 그 뒤 장면 길이와 상관없다", () => {
    const e = detachSound(base, "a", "s");
    expect(heard(e)).toEqual(heard(base));
    expect(heardIn(trimCut(e, "a", "end", -1, "push", lengthOf).edit).find((h) => h.cut === null)).toMatchObject({ start: 0, seconds: 3 });
  });
  it("음악을 작게 하는 때의 크기를 미리 보기와 저장이 같은 값으로 읽는다", () => {
    const levels = levelsOf({ start: 0, seconds: 7, volume: 0.6, fadeOut: 1, dips: [{ from: 2, to: 4 }] }, 7);
    expect(levelAt(levels, 1)).toBeCloseTo(0.6);
    expect(levelAt(levels, 3)).toBeLessThan(0.3);
    expect(levelAt(levels, 5)).toBeCloseTo(0.6);
    expect(levelAt(levels, 6.99)).toBeLessThan(0.05);
    expect(levels.every(([t], i) => !i || t >= levels[i - 1][0])).toBe(true);
  });
  it("예전에 저장한 편집도 그대로 읽는다", () => {
    const old: EditPlan = { ...base, lines: undefined, overs: undefined };
    expect(shownAt(old, 4.2)?.source).toBe("진열");
    expect(captionsOf(setLine(old, "l", { text: "" }))).toHaveLength(2);
    expect((old.sounds ?? []) as Sound[]).toEqual([]);
  });
});
