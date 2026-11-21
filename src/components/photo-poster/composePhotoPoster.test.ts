import { describe, expect, it } from "vitest";
import type { ImageLayer, Layer, ShapeLayer, TextLayer } from "../banner-editor/templates";
import { GAP, POSTER_TONES, ROW_GAP, composePhotoPoster, type PhotoPosterInput, type PosterMenu } from "./composePhotoPoster";

const menu = (name: string, price: string, ratio: number, desc = "깊고 진한 육수에 직접 뽑은 면을 말아 내요"): PosterMenu => ({ name, price, desc, photo: { src: "data:image/webp;base64,AAAA", w: Math.round(1000 * ratio), h: 1000 } });
const MENUS = [menu("진한 멸치 국수", "6500", 1.5), menu("어묵 우동", "7,000원", 1), menu("유부 김밥 한 줄", "4000", 0.7)];
const input = (n: number, over: Partial<PhotoPosterInput> = {}): PhotoPosterInput => ({ shop: "모퉁이 국수", headline: "선선한 바람이 불면 따끈한 국물 한 그릇", sub: "쌀쌀해진 날씨, 따뜻한 한 끼로 채워 보세요", tone: "butter", menus: MENUS.slice(0, n), ...over });

type Box = { x: number; y: number; w: number; h: number };
const textBox = (l: TextLayer): Box => ({ x: l.x, y: l.y, w: l.width, h: l.text.split("\n").length * l.fontSize * (l.lineHeight ?? 1.25) });
const imageBox = (l: ImageLayer): Box => ({ x: l.x, y: l.y, w: l.width, h: l.height });
const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const texts = (L: Layer[]) => L.filter((l): l is TextLayer => l.kind === "text");
const images = (L: Layer[]) => L.filter((l): l is ImageLayer => l.kind === "image");

describe("사진 포스터 배치", () => {
  for (const n of [1, 2, 3]) {
    it(`메뉴 ${n}개: 사진 ${n}장이 판 안에 있고 글과 겹치지 않는다`, () => {
      const { size, layers } = composePhotoPoster(input(n));
      const imgs = images(layers);
      expect(imgs).toHaveLength(n);
      for (const im of imgs.map(imageBox)) {
        expect(im.x).toBeGreaterThanOrEqual(0);
        expect(im.y).toBeGreaterThanOrEqual(0);
        expect(im.x + im.w).toBeLessThanOrEqual(size.width);
        expect(im.y + im.h).toBeLessThanOrEqual(size.height);
        for (const t of texts(layers)) expect(hit(im, textBox(t)), `"${t.text}" 가 사진과 겹침`).toBe(false);
      }
      for (const t of texts(layers).map(textBox)) {
        expect(t.x).toBeGreaterThanOrEqual(0);
        expect(t.x + t.w).toBeLessThanOrEqual(size.width);
        expect(t.y + t.h).toBeLessThanOrEqual(size.height);
      }
    });

    it(`메뉴 ${n}개: 사진 비율을 그대로 둔다 (찌그러뜨리지 않음)`, () => {
      const imgs = images(composePhotoPoster(input(n)).layers);
      imgs.forEach((im, i) => expect(im.width / im.height).toBeCloseTo(MENUS[i].photo!.w / MENUS[i].photo!.h, 1));
    });
  }

  it("가격은 적은 그대로 한 번씩, 모두 같은 뱃지에", () => {
    const { layers } = composePhotoPoster(input(3));
    const all = texts(layers).map((t) => t.text);
    for (const p of ["6,500원", "7,000원", "4,000원"]) expect(all.filter((t) => t === p)).toHaveLength(1);
    const badges = layers.filter((l): l is ShapeLayer => l.kind === "rect" && Boolean(l.group?.startsWith("menu-")));
    expect(badges).toHaveLength(3);
    expect(new Set(badges.map((b) => JSON.stringify(b.fill))).size).toBe(1);
  });

  it("메뉴 수에 따라 구도가 달라진다: 1 가운데 아래 · 2 대각선 · 3 지그재그", () => {
    const mid = (l: ImageLayer) => l.x + l.width / 2;
    const one = composePhotoPoster(input(1));
    const [a] = images(one.layers);
    expect(Math.abs(mid(a) - one.size.width / 2)).toBeLessThan(2);
    expect(a.y + a.height / 2).toBeGreaterThan(one.size.height / 2);
    const two = composePhotoPoster(input(2));
    const [b, c] = images(two.layers);
    expect(mid(b)).toBeLessThan(two.size.width / 2);
    expect(mid(c)).toBeGreaterThan(two.size.width / 2);
    expect(c.y).toBeGreaterThan(b.y);
    const three = composePhotoPoster(input(3));
    const sides = images(three.layers).map((l) => (mid(l) < three.size.width / 2 ? "L" : "R"));
    expect(sides).toEqual(["L", "R", "L"]);
  });

  it("큰 제목은 글자를 빼지 않고 두 줄 안에", () => {
    const long = "선선한 바람이 불어오는 계절에는 따끈하고 진한 국물 한 그릇이 생각나요";
    const { layers } = composePhotoPoster(input(1, { headline: long }));
    const head = texts(layers).find((t) => t.text.replace(/\s/g, "") === long.replace(/\s/g, ""));
    expect(head).toBeDefined();
    expect(head!.text.split("\n").length).toBeLessThanOrEqual(2);
  });

  it("비운 칸은 그리지 않는다 (지어내지 않음)", () => {
    const { layers } = composePhotoPoster(input(2, { shop: "", sub: "", menus: [{ name: "국수", price: "", desc: "", photo: null }, { name: "", price: "", desc: "", photo: null }] }));
    expect(texts(layers).map((t) => t.text.replace(/\s/g, ""))).toEqual(["선선한바람이불면따끈한국물한그릇", "국수"]);
    expect(layers.some((l) => l.kind === "rect" && l.group?.startsWith("menu-"))).toBe(false);
    expect(images(layers)).toHaveLength(2);
  });

  it("메뉴는 세 개까지, 색은 목록에 있는 것만", () => {
    expect(images(composePhotoPoster(input(3, { menus: [...MENUS, MENUS[0]] })).layers)).toHaveLength(3);
    for (const t of POSTER_TONES) {
      const { size, layers } = composePhotoPoster(input(1, { tone: t.id }));
      expect(layers[0]).toMatchObject({ kind: "rect", x: 0, y: 0, width: size.width, height: size.height, fill: t.bg, locked: true });
    }
  });
  // 2026-11-22 사용자 "텍스트와 사진 간격이 너무 멀고, 간격이 일정하지 않고 가지각색"
  describe("간격은 사진 모양과 상관없이 늘 같다", () => {
    const shapes = [[1.5, 1, 0.7], [2.2, 0.55, 1.3], [0.6, 0.6, 2]];
    const K = 1080 / 625;
    const boxOf = (L: Layer[]): Box => {
      const bs = L.map((l) => (l.kind === "text" ? textBox(l) : { x: l.x, y: l.y, w: (l as ImageLayer).width, h: (l as ImageLayer).height }));
      const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
      return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
    };
    const parts = (layers: Layer[], i: number) => ({ photo: layers.find((l) => l.id === `photo-${i}`) as ImageLayer, cap: boxOf(layers.filter((l) => l.group === `menu-${i}`)) });

    for (const n of [2, 3]) {
      for (const ratios of shapes) {
        it(`메뉴 ${n}개 (사진 비율 ${ratios.slice(0, n).join("·")}): 사진 ↔ 글 · 줄 ↔ 줄 간격이 같다`, () => {
          const menus = ratios.slice(0, n).map((r, i) => menu(MENUS[i].name, MENUS[i].price, r));
          const { layers } = composePhotoPoster(input(n, { menus }));
          const rows = menus.map((_, i) => parts(layers, i));
          for (const { photo, cap } of rows) {
            const gap = cap.x > photo.x ? cap.x - (photo.x + photo.width) : photo.x - (cap.x + cap.w);
            expect(gap / K).toBeGreaterThan(GAP - 4);
            expect(gap / K).toBeLessThan(GAP + 1);
          }
          for (let i = 1; i < rows.length; i++) {
            const prev = boxOf([rows[i - 1].photo, ...layers.filter((l) => l.group === `menu-${i - 1}`)]);
            const next = boxOf([rows[i].photo, ...layers.filter((l) => l.group === `menu-${i}`)]);
            expect(Math.abs((next.y - (prev.y + prev.h)) / K - ROW_GAP)).toBeLessThan(1.5);
          }
        });
      }
    }

    for (const r of [2.2, 1, 0.6]) {
      it(`메뉴 1개 (사진 비율 ${r}): 가격 바로 아래 같은 간격으로 사진`, () => {
        const { layers } = composePhotoPoster(input(1, { menus: [menu("진한 멸치 국수", "6500", r)] }));
        const { photo, cap } = parts(layers, 0);
        expect(Math.abs((photo.y - (cap.y + cap.h)) / K - GAP)).toBeLessThan(1.5);
      });
    }
  });
});
