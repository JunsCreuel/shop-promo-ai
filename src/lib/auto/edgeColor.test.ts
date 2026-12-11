import { describe, expect, it } from "vitest";
import { edgeColor } from "./edgeColor";

describe("투명 층 가장자리 색", () => {
  it("투명한 곳과 맞닿은 불투명 픽셀들의 평균", () => {
    const W = 6,
      H = 6;
    const l = new Uint8Array(W * H * 4);
    // 가운데 4×4 불투명: 테두리는 (200,100,0), 안쪽 2×2 는 (0,0,255)
    for (let y = 1; y <= 4; y++)
      for (let x = 1; x <= 4; x++)
        l.set(
          x === 1 || x === 4 || y === 1 || y === 4 ? [200, 100, 0, 255] : [0, 0, 255, 255],
          (y * W + x) * 4,
        );
    expect(edgeColor(l, W, H)).toEqual({ r: 200, g: 100, b: 0 });
  });
  it("불투명 픽셀이 없으면 회색", () => {
    expect(edgeColor(new Uint8Array(4 * 4 * 4), 4, 4)).toEqual({ r: 128, g: 128, b: 128 });
  });
});
