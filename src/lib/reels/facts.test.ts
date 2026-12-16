import { describe, expect, it } from "vitest";
import { emptyBrief, type Brief } from "./brief";
import type { EditPlan } from "./edit";
import { absentFacts, addFacts, oddTexts } from "./facts";
import { changesOf, planEdits, refit, refreshFacts } from "./planEdits";
import { effectsOf, type Reference } from "./reference";
import { CENTER_BOX, type Source } from "./source";
import { repeatsIn, swapsFor, usedIn, viewsOf } from "./views";

const grid = { cols: 2, rows: 2, luma: [60, 60, 60, 60], busy: [0.02, 0.02, 0.02, 0.02] };
const source = (id: string, part: Partial<Source>): Source => ({ id, name: id, kind: "photo", width: 900, height: 1600, length: 0, thumb: "", role: "detail", shows: "", ask: "", say: "", subject: CENTER_BOX, point: CENTER_BOX, grid, tone: "#402020", moments: [], still: false, hasSound: false, ...part });
const whole = source("전체", { role: "whole", width: 1200, height: 797 });
const slice = source("단면", { role: "inside", ask: "위에만 딸기가 있나?", say: "속에도 딸기가 한 줄." });
const bare: Brief = { ...emptyBrief(), shop: "시험 빵집", product: "딸기 케이크" };
const full: Brief = { ...bare, price: "1호 32,000원", until: "12월 20일", contact: "DM" };
const words = (e: EditPlan) => e.cuts.flatMap((c) => c.texts.map((t) => t.text));

describe("나중에 채운 예약 정보", () => {
  const plans = planEdits({ brief: bare, sources: [slice, whole] }).plans;
  it("가격 · 마감일 · 예약 방법 없이 만든 뒤 채우면 빠진 것을 알리고 두 안에 더한다", () => {
    for (const e of plans) {
      expect(absentFacts(refreshFacts(e, full), full)).toEqual(["price", "action"]);
      const next = refit(e, full, [slice, whole]);
      expect(words(next)).toEqual(expect.arrayContaining(["1호 32,000원", "12월 20일까지 DM으로 예약"]));
      expect(absentFacts(next, full)).toEqual([]);
    }
  });
  it("마감일이 없어도 예약 방법만으로 안내한다", () => {
    for (const e of plans) expect(words(refit(e, { ...bare, contact: "DM" }, [slice, whole]))).toContain("DM으로 예약");
  });
  it("더한 자막은 읽을 시간을 얻고, 가격이 예약 안내보다 앞에 온다", () => {
    const next = refit(plans[0], full, [slice, whole]);
    const last = next.cuts[next.cuts.length - 1];
    expect(last.seconds).toBeGreaterThan(plans[0].cuts[plans[0].cuts.length - 1].seconds);
    expect(last.texts.map((t) => t.fact)).toEqual(["shop", "price", "action"]);
  });
  it("담당자가 지운 정보는 다시 넣지 않고, 손으로 쓴 글과 그 자리는 그대로 둔다", () => {
    const mine: EditPlan = { ...plans[0], dropped: ["price"], cuts: plans[0].cuts.map((c, i, all) => (i < all.length - 1 ? c : { ...c, texts: [{ text: "손으로 쓴 글", size: "mid", place: "top", look: "box", ink: "light", from: 0, to: null }] })) };
    expect(absentFacts(mine, full)).toEqual(["shop", "action"]);
    const next = addFacts(mine, full, ["action"], [slice, whole]);
    const last = next.cuts[next.cuts.length - 1].texts;
    expect(last[0]).toMatchObject({ text: "손으로 쓴 글", look: "box" });
    expect(last[1]).toMatchObject({ text: "12월 20일까지 DM으로 예약", place: "top" });
    expect(words(next)).not.toContain("1호 32,000원");
  });
  it("손으로 쓴 글에 옛 가격 · 날짜가 남으면 알린다", () => {
    const e: EditPlan = { ...plans[0], cuts: [{ ...plans[0].cuts[0], texts: [{ text: "1호 3만2000원에 만나요", size: "mid", place: "top", look: "plain", ink: "light", from: 0, to: null }] }] };
    expect(oddTexts({ ...e, cuts: [{ ...e.cuts[0], texts: [{ ...e.cuts[0].texts[0], text: "1호 32,000원" }] }] }, { ...full, price: "1호 35,000원" })).toEqual([{ index: 0, text: "1호 32,000원" }]);
    expect(oddTexts({ ...e, cuts: [{ ...e.cuts[0], texts: [{ ...e.cuts[0].texts[0], text: "1호 3.2만원" }] }] }, full)).toEqual([]);
    expect(oddTexts({ ...e, cuts: [{ ...e.cuts[0], texts: [{ ...e.cuts[0].texts[0], text: "12월 24일 마감" }] }] }, full)).toHaveLength(1);
  });
  it("가격이 여러 줄이면 고른 줄을 영상에 넣는다", () => {
    const two = { ...full, price: "1호 32,000원\n2호 45,000원" };
    expect(words(planEdits({ brief: two, sources: [slice, whole] }).plans[0])).toContain("1호 32,000원");
    const second = words(planEdits({ brief: { ...two, priceLine: 1 }, sources: [slice, whole] }).plans[0]);
    expect(second).toContain("2호 45,000원");
    expect(second).not.toContain("1호 32,000원");
  });
});

describe("긴 영상 한 편", () => {
  const at = (n: number, kind: "change" | "reveal" = "change", note = "") => ({ at: n, kind, note });
  const long = source("긴 영상", { kind: "video", role: "inside", length: 48, ask: "위에만 딸기가 있나?", say: "속에도 딸기가 한 줄.", moments: [at(6, "change", "딸기 올리기"), at(15), at(27, "reveal"), at(39, "change", "완성된 케이크")] });
  const { plans } = planEdits({ brief: full, sources: [long] });
  const lengthOf = () => 48;
  it("순간마다 장면 하나로 나눈다. 답은 드러나는 장면에만", () => {
    const views = viewsOf(long);
    expect(views.map((v) => v.from)).toEqual([0, 14.2, 26.2, 38.2]);
    expect(views.filter((v) => v.say)).toHaveLength(1);
    expect(viewsOf({ ...long, moments: [at(6), at(7)] })).toHaveLength(1);
  });
  it("두 안 모두 서로 다른 순간을 쓰고 같은 구간으로 돌아가지 않는다", () => {
    for (const e of plans) expect(repeatsIn(e, lengthOf)).toEqual([]);
    expect(new Set(plans[0].cuts.map((c) => Math.floor(c.from / 12))).size).toBeGreaterThanOrEqual(3);
    expect(plans[0].cuts[0].from).toBeCloseTo(26.2);
    expect(plans[1].cuts[0].from).toBeCloseTo(38.2);
  });
  it("장면이 하나뿐이면 앞으로 돌아가지 않고 이어서 보여 준다", () => {
    const one = { ...long, moments: [at(27, "reveal")] };
    for (const e of planEdits({ brief: full, sources: [one] }).plans) expect(repeatsIn(e, lengthOf)).toEqual([]);
  });
  it("겹친 컷을 찾고, 아직 쓰지 않은 장면을 먼저 바꿀 거리로 준다", () => {
    const e = { ...plans[0], cuts: [...plans[0].cuts.slice(0, 2), { ...plans[0].cuts[0], id: "again" }] };
    const last = e.cuts.length - 1;
    expect(repeatsIn(e, lengthOf)).toEqual([{ index: last, of: 0 }]);
    expect(repeatsIn({ ...e, cuts: e.cuts.map((c, i) => (i === last ? { ...c, again: true } : c)) }, lengthOf)).toEqual([]);
    const all = swapsFor(e, last, [long]);
    const swaps = all.filter((s) => s.used === null);
    expect(swaps.length).toBeGreaterThan(0);
    // 이미 쓰는 장면은 뒤에, 그 번호와 같이 (제외한 자료는 아예 없음)
    expect(all.slice(swaps.length).every((s) => s.used !== null && s.used !== last)).toBe(true);
    expect(swapsFor(e, last, [{ ...long, off: true }])).toEqual([]);
    for (const s of swaps) expect(repeatsIn({ cuts: e.cuts.map((c, i) => (i === last ? { ...c, from: s.from } : c)) }, lengthOf)).toEqual([]);
    expect(usedIn(e, "긴 영상", 48)).toHaveLength(e.cuts.length);
  });
});

describe("이어 붙인 영상 · 닮은 화면", () => {
  const joined = source("이어 붙인 영상", { kind: "video", length: 10, cuts: [1.53, 2.7, 6.1], blank: [[0, 1.5]], moments: [{ at: 2.7, kind: "change", note: "" }, { at: 6.14, kind: "change", note: "" }] });
  it("장면은 화면이 바뀌는 곳을 넘지 않고, 단색 구간은 장면으로 내놓지 않는다", () => {
    expect(viewsOf(joined).map((v) => [v.from, v.to])).toEqual([[1.6, 2.7], [2.7, 6.1], [6.1, 10]]);
  });
  it("교체 후보도 바뀐 뒤 첫 프레임에서 시작하고, 짧으면 쓸 수 있는 길이를 알린다", () => {
    const { plans } = planEdits({ brief: full, sources: [slice] });
    const e = { ...plans[0], cuts: [{ ...plans[0].cuts[0], seconds: 2 }] };
    expect(swapsFor(e, 0, [joined]).map((s) => [s.from, s.seconds])).toEqual([[1.6, 1.1], [2.7, 2], [6.1, 2]]);
  });
  it("다른 파일이라도 구도가 거의 같으면 뒤로 보내고 번호를 붙인다", () => {
    const luma = Array.from({ length: 240 }, (_, i) => (i * 37) % 200);
    const pic = (id: string, l: number[]) => source(id, { grid: { cols: 12, rows: 20, luma: l, busy: l.map(() => 0.1) } });
    const [a, near, far] = [pic("a", luma), pic("near", luma.map((v) => v * 0.8 + 20)), pic("far", [...luma].reverse().map((v, i) => (i % 3 ? v : 255 - v)))];
    const cut = planEdits({ brief: bare, sources: [a] }).plans[0].cuts[0];
    const list = swapsFor({ cuts: [cut, { ...cut, id: "b", source: "다른 것" }] }, 1, [a, near, far]);
    expect(list.map((s) => [s.source, s.used, s.like])).toEqual([["far", null, null], ["near", null, 0], ["a", 0, null]]);
  });
});

describe("다시 편집 · 참고 영상", () => {
  const ref: Reference = { id: "r1", title: "참고", file: "x.mp4", link: "", thumb: "", industry: "all", goal: "all", addedAt: "", length: 9, cuts: [], beats: [], likes: ["priceHold", "sound"], avoids: ["doubleText", "hardSell"], likeNote: "", avoidNote: "글자가 많음", needs: [] };
  it("실제로 달라진 시간만 적는다", () => {
    const [a] = planEdits({ brief: full, sources: [slice, whole] }).plans;
    const [b] = planEdits({ brief: full, sources: [slice, whole], refs: [{ ...ref, avoids: [] }] }).plans;
    expect(changesOf(a, a, (s) => s)).toEqual([]);
    expect(changesOf(a, b, (s) => s)[0]).toMatch(/^전체 .*초 → .*초$/);
  });
  it("피할 점이 편집에 들어가고, 들어가지 않은 항목은 담당자 확인으로 남는다", () => {
    const { plans, rhythm } = planEdits({ brief: full, sources: [slice, whole], refs: [ref] });
    expect(words(plans[0])).not.toContain("딸기 케이크");
    expect(effectsOf(ref, rhythm, plans).filter((x) => !x.done).map((x) => x.label)).toEqual(["소리에 맞춘 컷", "과장된 말", "글자가 많음"]);
  });
});
