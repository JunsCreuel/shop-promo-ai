import { describe, expect, it } from "vitest";
import { BANNER_SIZES, fitDraft, type Layer, type Layout } from "./templates";

/**
 * P-016 (2026-11-28 대표 제보 "크기 바꾸기 → A4 를 눌렀으면 전체가 그 크기에 맞게 줄고 늘어야 하는데, 칸만 줄어 사진은 크게 붙고 제목이 잘린다"):
 * 수정 화면 디자인 = 맨 아래 판(원본 그림, id "plate") + 그 위 글자·물건 조각(그림). 크기를 바꾸면 한 덩어리로 맞춰져야 한다.
 */
const size = (id: string) => BANNER_SIZES.find((s) => s.id === id)!;
const img = (id: string, x: number, y: number, width: number, height: number, locked = false) => ({ id, kind: "image", src: "data:x", x, y, width, height, ...(locked ? { locked: true } : {}) }) as Layer;

// 새 홍보물 3:4 한 장을 나눈 모양 (판 + 오른쪽 위 큰 제목 조각 + 아래 음식 조각)
const split: Layout = {
  w: 1536,
  h: 2048,
  layers: [img("plate", 0, 0, 1536, 2048, true), img("obj-0", 860, 120, 640, 260), img("obj-1", 200, 1500, 900, 480)],
};

/** 판 기준 상대 위치 (판의 왼쪽 위 = 0, 판 너비·높이 = 1) */
function rel(layers: Layer[], id: string) {
  const p = layers.find((l) => l.id === "plate")!;
  const l = layers.find((x) => x.id === id)!;
  return { x: (l.x - p.x) / p.width, y: (l.y - p.y) / p.width, w: l.width / p.width };
}

describe("크기 바꾸기 — 판이 있는 디자인은 한 덩어리로", () => {
  for (const to of ["a4", "a3", "sns", "web", "xbanner"]) {
    it(`3:4 → ${to}: 조각이 판 위 같은 자리·같은 비율, 모두 판 안`, () => {
      const out = fitDraft(split, size(to));
      for (const id of ["obj-0", "obj-1"]) {
        const a = rel(split.layers, id);
        const b = rel(out, id);
        expect(b.x).toBeCloseTo(a.x, 2);
        expect(b.y).toBeCloseTo(a.y, 2);
        expect(b.w).toBeCloseTo(a.w, 2);
      }
      const W = size(to).width;
      const H = size(to).height;
      for (const l of out) {
        expect(l.x).toBeGreaterThanOrEqual(-1);
        expect(l.y).toBeGreaterThanOrEqual(-1);
        expect(l.x + l.width).toBeLessThanOrEqual(W + 1);
        expect(l.y + (l as { height: number }).height).toBeLessThanOrEqual(H + 1);
      }
    });
  }

  it("판은 새 크기 안에 가운데, 한쪽은 꽉 참 (남는 곳은 바탕)", () => {
    const out = fitDraft(split, size("a4"));
    const p = out.find((l) => l.id === "plate")!;
    expect(p.width).toBe(size("a4").width);
    expect(Math.abs(p.y - (size("a4").height - (p as { height: number }).height) / 2)).toBeLessThanOrEqual(1);
  });

  it("A 계열끼리는 배치가 같다 (A2·A3·A4 똑같음, A5 148×210 은 비율이 0.3% 달라 몇 px 안)", () => {
    const a3 = fitDraft(split, size("a3"));
    const at = (from: string, to: string, layers: Layer[]) => fitDraft({ w: size(from).width, h: size(from).height, layers }, size(to));
    expect(at("a3", "a4", a3)).toEqual(a3);
    expect(at("a3", "a2", a3)).toEqual(a3);
    const a5 = at("a3", "pop", a3);
    a5.forEach((l, i) => {
      expect(Math.abs(l.x - a3[i].x)).toBeLessThanOrEqual(3);
      expect(Math.abs(l.y - a3[i].y)).toBeLessThanOrEqual(3);
      expect(Math.abs(l.width - a3[i].width)).toBeLessThanOrEqual(3);
    });
  });

  it("두 번 바꿔도 미끄러지지 않는다 (3:4 → 1:1 → A4)", () => {
    const sq = fitDraft(split, size("sns"));
    const a4 = fitDraft({ w: 1080, h: 1080, layers: sq }, size("a4"));
    for (const id of ["obj-0", "obj-1"]) {
      expect(rel(a4, id).x).toBeCloseTo(rel(split.layers, id).x, 2);
      expect(rel(a4, id).y).toBeCloseTo(rel(split.layers, id).y, 2);
    }
  });
});
