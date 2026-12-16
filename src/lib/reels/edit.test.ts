import { describe, expect, it } from "vitest";
import { actionLine, briefPost, byWay, emptyBrief, missingOf, type Brief } from "./brief";
import { cutAt, editSeconds, sourceAt, templateEdit, type EditPlan } from "./edit";
import { repeats, shapeOf, type Habit } from "./habit";
import { differences, planEdits, recommend, refreshFacts, snapToBeats } from "./planEdits";
import { focusOf } from "./focus";
import { applySeen, sayable, tidyLook } from "./look";
import type { Reference } from "./reference";
import { CENTER_BOX, byHand, plainCut, seenAt, spotFor, type Source } from "./source";
import { longestStill } from "./views";

const grid = { cols: 2, rows: 2, luma: [60, 60, 60, 60], busy: [0.02, 0.02, 0.02, 0.02] };
const source = (id: string, part: Partial<Source>): Source => ({ id, name: id, kind: "photo", width: 900, height: 1600, length: 0, thumb: "", role: "detail", shows: "", ask: "", say: "", subject: CENTER_BOX, point: CENTER_BOX, grid, tone: "#402020", moments: [], still: false, hasSound: false, ...part });

// 검증용 사례 (값은 이 시험에만 있다)
const whole = source("전체", { role: "whole", width: 1200, height: 797, subject: { x0: 0.14, y0: 0.09, x1: 0.88, y1: 0.98 } });
const slice = source("단면", { role: "inside", height: 1129, ask: "위에만 딸기가 있나?", say: "속에도 딸기가 한 줄.", point: { x0: 0.2, y0: 0.52, x1: 0.82, y1: 0.67 } });
const hand = source("손", { role: "action" });
const brief: Brief = { ...emptyBrief(), shop: "시험 빵집", product: "딸기 케이크", price: "1호 32,000원", until: "12월 20일" };
const words = (e: EditPlan) => e.cuts.flatMap((c) => c.texts.map((t) => t.text));
const order = (e: EditPlan) => e.cuts.map((c) => c.source).filter((s, i, all) => s !== all[i - 1]);

describe("두 편집안", () => {
  const { plans, missing } = planEdits({ brief, sources: [hand, slice, whole] });
  const [a, b] = plans;
  it("첫 화면 · 차례 · 쓴 원본 수가 다르다", () => {
    expect(order(a)).toEqual(["단면", "손", "전체"]);
    expect(order(b)).toEqual(["전체", "단면", "손"]);
    expect(b.unused).toEqual([]);
    expect(differences(a, b, (s) => s).length).toBeGreaterThanOrEqual(3);
  });
  it("자막 없는 컷이 있고, 움직임을 넣지 않고, 모든 컷에 까닭이 있다", () => {
    for (const e of [a, b]) {
      expect(e.cuts.some((c) => !c.texts.length)).toBe(true);
      expect(e.cuts.every((c) => c.motion === "none" && c.reason && c.next)).toBe(true);
    }
  });
  it("접수처를 모르면 만들지 않고 담당자에게만 알린다", () => {
    expect(words(a).concat(words(b)).join(" ")).not.toMatch(/DM|전화|링크|댓글|\[/);
    expect(missing).toEqual([expect.objectContaining({ key: "contact", ask: "예약은 어디로 받으세요?" })]);
    expect(briefPost(brief)).not.toContain("DM");
    expect(words(planEdits({ brief: { ...brief, contact: "DM" }, sources: [slice, whole] }).plans[0])).toContain("12월 20일까지 DM으로 예약");
  });
  it("정보를 고치면 영상 속 글도 바뀌고, 손으로 고친 글은 남는다", () => {
    const mine: EditPlan = { ...a, cuts: a.cuts.map((c, i) => (i ? c : { ...c, texts: [{ ...c.texts[0], text: "손으로 쓴 글" }] })) };
    const next = words(refreshFacts(mine, { ...brief, contact: "DM" }));
    expect(next).toContain("12월 20일까지 DM으로 예약");
    expect(next).toContain("손으로 쓴 글");
  });
  it("가격은 마지막까지 남는다", () => {
    for (const e of [a, b]) expect(e.cuts[e.cuts.length - 1].texts.some((t) => t.text === "1호 32,000원")).toBe(true);
  });
  it("단면을 빼면 단면 문구도 사라지고 다른 장면으로 짠다", () => {
    const next = planEdits({ brief, sources: [hand, whole] });
    expect(next.plans.flatMap(words).join(" ")).not.toContain("속에도");
    expect(next.plans.map((e) => order(e)[0])).toEqual(["손", "전체"]);
    expect(next.plans[0].question).toBe("");
    expect(words(next.plans[0]).filter((t) => t === "딸기 케이크")).toHaveLength(1);
    expect(recommend(next)).toBe("notice");
  });
  it("원본 하나 · 정보가 거의 없어도 빈 글이나 임시 문구를 넣지 않는다", () => {
    const next = planEdits({ brief: { ...emptyBrief(), shop: "시험 빵집" }, sources: [hand] });
    expect(next.plans.flatMap(words).every((t) => t === "시험 빵집")).toBe(true);
    expect(next.plans.every((e) => editSeconds(e) >= 2)).toBe(true);
    expect(next).toMatchObject({ one: true });
    expect(recommend(next)).toBe(next.plans[0].id);
  });
});

describe("원본 동영상", () => {
  const video = source("빼는 조각", { ...slice, id: "빼는 조각", kind: "video", length: 6, moments: [{ at: 3.2, kind: "reveal", note: "" }], hasSound: true });
  it("드러나는 순간과 그 뒤까지 남기고 문구는 그때 붙는다", () => {
    const { plans } = planEdits({ brief, sources: [video, whole] });
    for (const e of plans) {
      const c = e.cuts.find((x) => x.source === "빼는 조각")!;
      expect(c.from).toBeLessThan(3.2);
      expect(c.from + c.seconds).toBeGreaterThanOrEqual(4);
      expect(c.volume).toBe(1);
    }
    expect(plans[0].cuts[0].texts[0].from).toBeCloseTo(3.2 - plans[0].cuts[0].from);
  });
  it("어느 컷도 원본 길이를 넘지 않는다 (멈춘 화면으로 채우지 않는다)", () => {
    const short = { ...video, length: 1.5, moments: [{ at: 1.2, kind: "reveal" as const, note: "" }] };
    for (const e of planEdits({ brief, sources: [short] }).plans) for (const c of e.cuts) expect(c.from + c.seconds).toBeLessThanOrEqual(1.5);
  });
});

describe("같은 사진이 오래 이어지지 않게", () => {
  const still = () => true;
  it("사진만 있으면 같은 사진을 3초 넘게 잇지 않고, 안 쓴 사진을 마지막에 쓴다", () => {
    for (const all of [[slice, whole], [hand, slice, whole], [whole]]) {
      for (const e of planEdits({ brief: { ...brief, contact: "DM" }, sources: all }).plans) {
        expect(longestStill(e, still)).toBeLessThanOrEqual(3);
        expect(new Set(order(e)).size).toBe(Math.min(all.length, 3));
      }
    }
  });
  it("쓸 장면이 하나면 안도 하나", () => {
    expect(planEdits({ brief, sources: [whole] })).toMatchObject({ one: true, plans: [{ id: "answer" }] });
    expect(planEdits({ brief, sources: [slice, whole] }).one).toBe(false);
  });
});

describe("장면마다 다른 자막 자리", () => {
  it("이어 붙인 영상은 그 장면에서 잰 자리로 자막을 놓고, 담당자가 고친 자리는 지킨다", () => {
    const grid = (up: number) => ({ cols: 1, rows: 2, luma: [30, 30], busy: [up, 0.5 - up] });
    const box = (y0: number, y1: number) => ({ x0: 0, x1: 1, y0, y1 });
    const s = { ...hand, grid: grid(0.25), looks: [0, 3].map((at) => ({ at, sharp: 1, light: 0.5, shake: 0, print: [], grid: grid(at ? 0.5 : 0), subject: at ? box(0, 0.5) : box(0.5, 1), point: at ? box(0, 0.5) : box(0.5, 1) })) };
    const f = { view: "fill" as const, x: 0.5, y: 0.5, zoom: 1 };
    expect([0, 2.5, 3, 5].map((at) => spotFor(seenAt(s, at), f, 100).place)).toEqual(["top", "top", "bottom", "bottom"]);
    expect(seenAt(byHand(s, { point: CENTER_BOX }), 4).point).toEqual(CENTER_BOX);
  });
});

describe("컷과 시간", () => {
  it("프레임이 바뀌는 때에 꼭 맞아도 그 프레임을 보고, 마지막 프레임을 넘지 않는다", () => {
    for (let i = 0; i < 270; i++) expect(Math.floor(sourceAt(2.7, i / 30, 60) * 30 + 1e-9)).toBe(81 + i);
    expect(Math.floor(sourceAt(0, 99, 10) * 30)).toBe(299);
    expect(sourceAt(0, 0, 0)).toBe(0);
  });
});

describe("참고 영상과 가게 의견", () => {
  const ref: Reference = { id: "r1", title: "상자 여는 영상", file: "x.mp4", link: "", thumb: "", industry: "all", goal: "all", addedAt: "", length: 9, cuts: [1.2, 3], beats: [{ at: 0, kind: "first", note: "" }, { at: 1.2, kind: "reveal", note: "" }], likes: ["tease"], avoids: [], likeNote: "", avoidNote: "", needs: ["inside"] };
  const lift = source("들기", { role: "action", kind: "video", length: 4, moments: [{ at: 1.5, kind: "change", note: "" }] });
  it("기대하게 한 뒤 공개하는 참고 영상이 있고 동작 원본이 있으면 그 차례로", () => {
    const { plans } = planEdits({ brief, sources: [lift, slice, whole], refs: [ref] });
    expect(order(plans[0]).slice(0, 2)).toEqual(["들기", "단면"]);
    expect(plans[0].cuts[1].like).toEqual({ ref: "r1", at: 1.2 });
  });
  it("보지 못한 링크와 맞는 원본이 없는 참고는 쓰지 않고 까닭을 남긴다", () => {
    const { rhythm } = planEdits({ brief, sources: [whole], refs: [ref, { ...ref, id: "r2", file: "", link: "https://example.com" }] });
    expect(rhythm.used).toEqual([]);
    expect(rhythm.skipped.map((s) => s.why)).toEqual(["맞는 자료 없음", "영상 파일 없음"]);
  });
  it("가격을 더 오래 보여 달라는 의견은 그 가게의 가격 컷만 늘린다", () => {
    const habit: Habit = { shop: "시험 빵집", log: [{ at: "", plan: "notice", wishes: ["priceLonger"], note: "" }] };
    const at = (h?: Habit) => planEdits({ brief, sources: [slice, whole], habit: h }).plans[1].cuts.map((c) => c.seconds);
    const [plain, longer] = [at(), at(habit)];
    expect(longer[2] - plain[2]).toBeCloseTo(0.6);
    expect(longer.slice(0, 2)).toEqual(plain.slice(0, 2));
  });
  it("최근 영상과 첫 컷 · 차례가 겹치면 알린다", () => {
    const { plans } = planEdits({ brief, sources: [slice, whole] });
    const roleOf = (id: string) => [slice, whole].find((s) => s.id === id)?.role;
    expect(repeats(shapeOf("이번", plans[0], roleOf), [shapeOf("지난주", plans[0], roleOf)])[0]).toContain("첫 컷(속 · 단면)");
    expect(repeats(shapeOf("이번", plans[0], roleOf), [shapeOf("지난주", plans[1], roleOf)])[0] ?? "").not.toContain("첫 컷");
  });
});

describe("글자 자리와 글", () => {
  it("가리면 안 되는 자리를 피한다", () => {
    const low = { ...slice, point: { x0: 0.2, y0: 0.7, x1: 0.8, y1: 0.8 } };
    expect(spotFor(low, { view: "fill", x: 0.5, y: 0.5, zoom: 1 }, 100).place).toBe("top");
    expect(spotFor(slice, { view: "fill", x: 0.5, y: 0.5, zoom: 1 }, 100).covers).toBe(0);
  });
  it("복잡하거나 밝은 자리에만 그늘을 깐다", () => {
    const f = { view: "fill", x: 0.5, y: 0.5, zoom: 1 } as const;
    expect(spotFor(hand, f, 100)).toMatchObject({ look: "plain", ink: "light" });
    expect(spotFor({ ...hand, grid: { ...grid, luma: [240, 240, 240, 240] } }, f, 100)).toMatchObject({ look: "plain", ink: "dark" });
    expect(spotFor({ ...hand, grid: { ...grid, busy: [0.4, 0.4, 0.4, 0.4] } }, f, 100).look).toBe("shade");
  });
  it("조사 · 전화번호 · 이미 예약이 든 이름", () => {
    expect(byWay("DM")).toBe("DM으로");
    expect(byWay("카톡")).toBe("카톡으로");
    expect(byWay("전화")).toBe("전화로");
    expect(actionLine({ ...brief, contact: "네이버 예약" })).toBe("12월 20일까지 네이버 예약");
    expect(actionLine({ ...brief, contact: "051-000-0000" })).toBe("12월 20일까지 예약 051-000-0000");
    expect(missingOf({ ...brief, contact: "DM" })).toEqual([]);
  });
  it("박자에 맞출 때 원본이 바뀌는 컷만, 가까울 때만 옮긴다", () => {
    const [a] = planEdits({ brief, sources: [slice, whole] }).plans;
    const at = a.cuts[0].seconds;
    expect(snapToBeats(a, [at - 0.2]).cuts[0].seconds).toBeCloseTo(at - 0.2);
    expect(snapToBeats(a, [at - 0.6]).cuts[0].seconds).toBe(at);
  });
});

describe("원본에서 본 것 다듬기", () => {
  it("적지 않은 숫자 · 접수처 · 과장된 말이 든 문구는 버린다", () => {
    expect(sayable("속에도 딸기가 한 줄.", brief)).toBe(true);
    for (const bad of ["딸기 12개가 통째로", "DM 으로 물어보세요", "역대급 딸기 케이크", ""]) expect(sayable(bad, brief)).toBe(false);
  });
  it("보낸 원본만 받고, 사진에는 드러나는 시각이 없다", () => {
    const row = { id: "a", role: "inside", shows: "조각", ask: "속은?", say: "속에도 딸기가 한 줄.", subject: { x0: 0, y0: 0, x1: 1, y1: 1 }, point: { x0: 0.5, y0: 0.5, x1: 0.4, y1: 0.4 }, reveal: 2 };
    const out = tidyLook({ sources: [row, { ...row, id: "없는 원본" }] }, brief, [{ id: "a", kind: "photo", length: 0 }]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ reveal: null, point: { x0: 0, y1: 1 } });
  });
});

describe("예전 틀", () => {
  it("고정 제목 · 확대 · 끝 장면이 예전 그대로 옮겨진다", () => {
    const e = templateEdit({ kind: "process", title: "제목", scenes: [{ label: "", caption: "하나", seconds: 2 }, { label: "", caption: "", seconds: 3 }], ending: "한 줄", post: "" }, "가게", [{ id: "1", from: 0 }, { id: "2", from: 1 }]);
    expect(e.cuts.map((c) => c.motion)).toEqual(["in", "out", "none"]);
    expect(e.cuts.map((c) => c.texts.map((t) => t.text))).toEqual([["제목", "하나"], ["제목"], ["가게", "한 줄"]]);
    expect(e.cuts[2]).toMatchObject({ source: "2", from: 4, seconds: 2.5 });
    expect(cutAt(e, 99)).toEqual({ index: 2, local: 2.5 });
  });
});

describe("담당자가 정한 것", () => {
  const cut = source("단면.jpg", { role: "inside", shows: "케이크 단면", ask: "딸기가 위에만 있나?", say: "속에도 딸기가 한 줄." });
  const all = source("전체.jpg", { role: "whole", shows: "완성된 케이크" });
  it("자동 분석은 직접 고친 칸을 덮어쓰지 않는다", () => {
    const mine = byHand({ ...cut, moments: [{ at: 1, kind: "reveal", note: "" }] }, { shows: "내가 적은 말", moments: [{ at: 1.4, kind: "reveal", note: "" }] });
    const next = applySeen(mine, { id: cut.id, role: "detail", shows: "분석한 말", ask: "", say: "", subject: CENTER_BOX, point: CENTER_BOX, reveal: 2 });
    expect([next.shows, next.role, next.moments.map((m) => m.at)]).toEqual(["내가 적은 말", "detail", [1.4]]);
  });
  it("강조할 부분에 맞는 자료는 두 안에 모두 들어가고, 맞는 것이 없으면 고르지 않는다", () => {
    expect(focusOf("케이크 안쪽 딸기", [all, cut])?.id).toBe("단면.jpg");
    expect(focusOf("주차장", [all, cut])).toBeNull();
    const { plans } = planEdits({ brief: emptyBrief(), sources: [all, cut], focus: "완성된 모습" });
    expect(plans.every((e) => e.cuts.some((c) => c.source === "전체.jpg"))).toBe(true);
  });
  it("정보를 이어 적어 자막이 길어지면 읽을 만큼 늘리고, 일부러 줄인 장면은 그대로 둔다", () => {
    const part = { ...emptyBrief(), shop: "밀담 베이커리", product: "딸기 케이크", until: "12월 20일까지" };
    const plan = planEdits({ brief: part, sources: [all, cut] }).plans[0];
    const last = (e: EditPlan) => e.cuts[e.cuts.length - 1].seconds;
    const full = { ...part, contact: "인스타그램 DM이나 매장 전화로 문의" };
    expect(last(refreshFacts(plan, full))).toBeGreaterThan(last(plan));
    const short = { ...plan, cuts: plan.cuts.map((c, i) => (i === plan.cuts.length - 1 ? { ...c, seconds: 0.8 } : c)) };
    expect(last(refreshFacts(short, full))).toBe(0.8);
  });
  it("자동 제안 없이 놓은 장면에는 자막도 움직임도 없다", () => {
    expect(plainCut(all)).toMatchObject({ source: "전체.jpg", texts: [], motion: "none", seconds: 2 });
    expect(plainCut(source("a.mp4", { kind: "video", length: 1.27 })).seconds).toBe(1.2);
  });
});
