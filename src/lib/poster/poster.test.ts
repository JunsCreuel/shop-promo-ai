import { describe, expect, it } from "vitest";
import { emptyBrief, type Brief } from "@/lib/reels/brief";
import type { Source } from "@/lib/reels/source";
import { bareDm, checksOf } from "./checks";
import { swatchesOf } from "./color";
import { bledArea, dragPhoto, layPoster, placePhoto, type Measure } from "./layout";
import { pdfOf } from "./pdf";
import { heightOf, lookOf, newPoster, textsOf, withLock, withOld, withOut, withPart, withPhoto, withSave, withWord, type OutId, type Poster } from "./poster";

const brief: Brief = { ...emptyBrief(), shop: "밀담 베이커리", product: "딸기 생크림 케이크", price: "1호 32,000원", until: "12월 20일", contact: "DM @mildam_example" };
const source = { id: "a.jpg", kind: "photo", width: 3000, height: 2000, length: 0, moments: [], subject: { x0: 0.4, y0: 0.2, x1: 0.8, y1: 0.8 } } as unknown as Source;
const first = newPoster(source, "#641c22");
const printed: Poster = { ...first, print: { paper: "a3", w: 297, h: 420, bleed: 3 } };
/** 한글 한 자를 글자 크기의 0.9 로 어림 */
const measure: Measure = (t, size) => [...t].reduce((n, c) => n + (/[가-힣]/.test(c) ? 0.9 : 0.5), 0) * size;
const lay = (p: Poster, out: OutId, b = brief) => layPoster(p, out, heightOf(p, out), textsOf(p, b), measure);
const check = (p: Poster, out: OutId, b = brief) => checksOf({ poster: p, out, laid: lay(p, out, b), brief: b, texts: textsOf(p, b), media: { w: 3000, h: 2000 } });
const box = (p: Poster, out: OutId, id: string, b = brief) => lay(p, out, b).parts.find((x) => x.id === id);

describe("포스터 배치", () => {
  it("상품명이 두 줄이어도 기간과 가격이 그대로 보이고 사진이 남는다", () => {
    const long = { ...brief, product: "크리스마스 한정 딸기 생크림 케이크 예약 안내" };
    for (const out of ["door", "sns"] as const) {
      const laid = lay(first, out, long);
      expect(box(first, out, "title", long)?.lines.length).toBeGreaterThan(1);
      expect(laid.parts.map((p) => p.id)).toEqual(["shop", "title", "until", "price", "contact"]);
      expect(laid.parts.every((p) => p.x0 >= 0 && p.x1 <= laid.w && p.y0 >= 0 && p.y1 <= laid.h)).toBe(true);
      expect((laid.photo?.y1 ?? 0) - (laid.photo?.y0 ?? 0)).toBeGreaterThan(laid.h * 0.4);
    }
  });
  it("한 문구를 키워도 다른 문구 크기는 그대로", () => {
    const big = withPart(first, "door", "until", { k: 1.6 });
    expect(box(big, "door", "until")?.size).toBeGreaterThan((box(first, "door", "until")?.size ?? 0) * 1.1);
    expect(box(big, "door", "price")?.size).toBe(box(first, "door", "price")?.size);
  });
  it("매장용을 고쳐도 SNS용 배치는 그대로", () => {
    const moved = withOut(withPart(withPart(first, "door", "until", { k: 1.5, dy: -0.1 }), "door", "price", { off: true }), "door", { photo: { ...first.outs.door.photo, zoom: 2, x: 0.1 } });
    expect(lay(moved, "sns")).toEqual(lay(first, "sns"));
    expect(moved.outs.sns).toBe(first.outs.sns);
  });
  it("문구를 멀리 옮겨도 포스터 밖으로 나가지 않는다", () => {
    const b = box(withPart(first, "door", "shop", { dx: -5, dy: -5 }), "door", "shop");
    expect([b?.x0, b?.y0]).toEqual([0, 0]);
    expect(b?.dx).toBeGreaterThan(-1);
  });
  it("사진은 재단 여백까지 빈 곳 없이 채우고, 끝에서 멈춘다", () => {
    const laid = lay(printed, "door");
    const area = bledArea(laid, laid.photo ?? { x0: 0, x1: 0, y0: 0, y1: 0 }, 10);
    const far = dragPhoto({ ...first.outs.door.photo, zoom: 1.4 }, area, 3000, 2000, 9999, 9999);
    const p = placePhoto(far, area, 3000, 2000);
    expect(p.x).toBeCloseTo(area.x0);
    expect(p.y).toBeCloseTo(area.y0);
    expect(p.x + p.w).toBeGreaterThanOrEqual(area.x1);
    expect(dragPhoto(far, area, 3000, 2000, 0, 0).x).toBeCloseTo(far.x);
  });
});

describe("글로 시작한 포스터", () => {
  const words = newPoster(null, "#F4EDE3");
  it("사진 없이 제목이 가장 크고, 겹치거나 밖으로 나가는 문구가 없다", () => {
    for (const out of ["door", "sns"] as const)
      for (const b of [brief, { ...brief, product: "크리스마스 한정 딸기 생크림 케이크 예약 안내" }]) {
        const { parts, photo, h } = lay(words, out, b);
        expect(photo).toBeNull();
        expect(parts.map((p) => p.id)).toEqual(["shop", "title", "until", "price", "contact"]);
        const title = parts.find((p) => p.id === "title");
        expect(Math.max(...parts.map((p) => p.size))).toBe(title?.size);
        expect(parts.every((p) => p.y0 >= 0 && p.y1 <= h)).toBe(true);
        expect(check(words, out, b).filter((c) => c.key.startsWith("hit"))).toEqual([]);
      }
  });
  it("제목만 있어도 놓인다", () => {
    expect(lay(words, "sns", { ...emptyBrief(), goal: "news", product: "임시 휴무" }).parts).toHaveLength(1);
    expect(lay(words, "sns", { ...emptyBrief(), goal: "news" }).parts).toEqual([]);
  });
  it("사진을 넣으면 두 쪽에 같이 들어가고, 그다음부터는 보던 쪽만 바뀐다", () => {
    const put = withPhoto(words, "sns", source, "#5c1010");
    expect([put.outs.door.photo.source, put.outs.sns.photo.source, put.band]).toEqual(["a.jpg", "a.jpg", "#5c1010"]);
    const again = withPhoto(put, "sns", { ...source, id: "b.jpg" }, "#000000");
    expect([again.outs.door.photo.source, again.outs.sns.photo.source, again.band]).toEqual(["a.jpg", "b.jpg", "#5c1010"]);
  });
});

describe("포스터 문구", () => {
  it("두 쪽이 같은 값을 쓰고 홍보 정보를 따라간다", () => {
    expect(textsOf(first, brief)).toMatchObject({ until: "12월 20일까지 예약", price: "1호 32,000원" });
    expect(textsOf(first, { ...brief, price: "1호 35,000원" }).price).toBe("1호 35,000원");
  });
  it("이 포스터만 고친 문구와 잠근 문구는 정보가 바뀌어도 남는다", () => {
    const own = withWord(first, "until", "20일 저녁까지", brief);
    const locked = withLock(own, "price", true, brief);
    const next = { ...brief, price: "1호 35,000원", until: "12월 22일" };
    expect(textsOf(locked, next)).toMatchObject({ until: "20일 저녁까지", price: "1호 32,000원" });
    expect(check(locked, "door", next).filter((c) => c.key.startsWith("own")).map((c) => c.text)).toEqual(["예약 마감 홍보 정보와 다름", "가격 홍보 정보와 다름"]);
    expect(withLock(withLock(first, "price", true, brief), "price", false, brief).words).toEqual({});
    expect(withWord(own, "until", "12월 20일까지 예약", brief).words).toEqual({});
  });
});

describe("출력 전 확인", () => {
  const states = (p: Poster, out: OutId, b = brief) => Object.fromEntries(check(p, out, b).map((c) => [c.key, c.state]));
  it("인쇄 규격을 모르면 재단선은 확인했다고 하지 않는다", () => {
    expect(states(first, "door")).toEqual({ print: "fix", contact: "ok" });
    expect(states(printed, "door")).toEqual({ print: "ok", edge: "ok", contact: "ok", ppi: "ok" });
  });
  it("매장용에 DM만 적혀 있으면 계정을 묻는다", () => {
    const dm = { ...brief, contact: "DM" };
    expect(states(printed, "door", dm).contact).toBe("fix");
    expect(states(printed, "sns", dm).contact).toBe("ok");
    expect(["DM", "인스타 DM", "dm "].every(bareDm)).toBe(true);
    expect(bareDm("DM @mildam")).toBe(false);
  });
  it("재단선에 가깝거나 겹친 문구를 짚는다", () => {
    expect(states(withPart(printed, "door", "until", { dx: -1 }), "door")["edge-until"]).toBe("fix");
    expect(states(withPart(printed, "door", "until", { dy: 0.1 }), "door")).toHaveProperty("hit-until-price", "fix");
  });
});

describe("저장한 시안", () => {
  const texts = textsOf(printed, brief);
  it("같은 모습이면 차수가 늘지 않고, 저장한 것은 나중 수정에 바뀌지 않는다", () => {
    const one = withSave(printed, "door", "t", texts, "1");
    expect(withSave(one, "door", "t", texts, "2").saves).toHaveLength(1);
    const two = withSave(withPart(one, "door", "until", { k: 1.4 }), "door", "t", texts, "3");
    expect(two.saves.map((s) => s.n)).toEqual([1, 2]);
    expect(two.saves[0].look).toEqual(lookOf(printed));
    expect(withSave(two, "sns", "t", texts, "4").saves[2].n).toBe(1);
  });
  it("지난 구도로 되돌려도 다른 쪽은 그대로", () => {
    const one = withSave(printed, "door", "t", texts, "1");
    const later = withPart(withPart(one, "door", "until", { k: 1.4 }), "sns", "until", { k: 0.8 });
    const back = withOld(later, one.saves[0]);
    expect(back.outs.door).toEqual(printed.outs.door);
    expect(back.outs.sns).toBe(later.outs.sns);
  });
});

describe("인쇄용 PDF", () => {
  it("쪽은 재단 여백까지, 재단선은 A3 그대로", () => {
    const pdf = pdfOf({ jpeg: new Uint8Array([255, 216, 10, 255, 217]), pw: 10, ph: 14, w: 297, h: 420, bleed: 3 });
    const text = [...pdf].map((b) => String.fromCharCode(b)).join("");
    const trim = /TrimBox \[([\d. ]+)\]/.exec(text)?.[1].split(" ").map(Number) ?? [];
    expect((trim[2] - trim[0]) / 72 * 25.4).toBeCloseTo(297, 2);
    expect((trim[3] - trim[1]) / 72 * 25.4).toBeCloseTo(420, 2);
    expect(Number(/MediaBox \[0 0 ([\d.]+)/.exec(text)?.[1]) / 72 * 25.4).toBeCloseTo(303, 2);
    // 목차가 가리키는 자리에 그 번호의 객체가 있다
    const start = Number(/startxref\n(\d+)/.exec(text)?.[1]);
    expect(text.slice(start, start + 4)).toBe("xref");
    [...text.slice(start).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => expect(text.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)).toBe(true));
  });
});

it("바탕색은 사진에 많은 색부터, 흰 글씨가 읽히게 짙게", () => {
  const red = Array.from({ length: 60 }, () => [170, 40, 50, 255]).flat();
  const green = Array.from({ length: 20 }, () => [60, 120, 60, 255]).flat();
  const [top, next] = swatchesOf([...red, ...green]);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(top.slice(i, i + 2), 16));
  expect(r).toBeGreaterThan(g * 2);
  expect(r * 0.299 + g * 0.587 + b * 0.114).toBeLessThan(60);
  expect(parseInt(next.slice(3, 5), 16)).toBeGreaterThan(parseInt(next.slice(1, 3), 16));
  expect(swatchesOf([])).toEqual(["#222222", "#F4EDE3"]);
});
