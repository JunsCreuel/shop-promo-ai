import { describe, expect, it } from "vitest";
import { alphaBox, topLayerAt, type HitLayer } from "./layerMath";

/** 레이어로 나누기 시험 (2026-11-19): 레이어마다 그림이 차지한 네모 · 누른 자리의 맨 위 레이어 */
function rgba(w: number, h: number, on: (x: number, y: number) => boolean): Uint8ClampedArray {
  const a = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) a[(y * w + x) * 4 + 3] = 255;
  return a;
}

describe("레이어 계산", () => {
  it("그림이 차지한 네모와 넓이 비율", () => {
    const a = rgba(10, 10, (x, y) => x >= 2 && x <= 4 && y >= 5 && y <= 8);
    expect(alphaBox(a, 10, 10)).toEqual({ box: { x: 2, y: 5, w: 3, h: 4 }, cover: 0.12 });
  });

  it("거의 투명한 점(가장자리 찌꺼기)은 세지 않는다, 빈 레이어는 네모 없음", () => {
    const a = rgba(4, 4, () => false);
    a[3] = 5;
    expect(alphaBox(a, 4, 4)).toEqual({ box: null, cover: 0 });
  });

  it("누른 자리의 맨 위(나중) 레이어를 고르고, 숨긴 레이어·옮긴 거리를 따진다", () => {
    const bg: HitLayer = { alpha: rgba(10, 10, () => true), w: 10, h: 10, dx: 0, dy: 0, visible: true };
    const cup: HitLayer = { alpha: rgba(10, 10, (x, y) => x < 3 && y < 3), w: 10, h: 10, dx: 0, dy: 0, visible: true };
    const layers = [bg, cup];
    expect(topLayerAt(layers, 1, 1)).toBe(1);
    expect(topLayerAt(layers, 8, 8)).toBe(0);
    // 컵을 오른쪽 아래로 5 옮기면 (1,1) 은 배경, (6,6) 이 컵
    cup.dx = 5;
    cup.dy = 5;
    expect(topLayerAt(layers, 1, 1)).toBe(0);
    expect(topLayerAt(layers, 6, 6)).toBe(1);
    // 숨긴 레이어는 고르지 않음, 바깥은 없음
    cup.visible = false;
    expect(topLayerAt(layers, 6, 6)).toBe(0);
    expect(topLayerAt(layers, 20, 20)).toBe(-1);
  });
});
