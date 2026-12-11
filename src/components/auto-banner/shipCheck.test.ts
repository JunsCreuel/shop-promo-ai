import { describe, expect, it } from "vitest";
import type { Layer, TextLayer } from "../banner-editor/templates";
import { BANNER_SIZES } from "../banner-editor/templates";
import { shipCheck } from "./shipCheck";

/** 출고 검수: 손님에게 보이기 전에 글자 뭉침·대비·화면 밖 글자를 고친다 */

const size = BANNER_SIZES.find((s) => s.id === "xbanner")!;
const bg: Layer = {
  id: "bg",
  kind: "rect",
  x: 0,
  y: 0,
  width: size.width,
  height: size.height,
  fill: "#182050",
  locked: true,
} as Layer;
const text = (o: Partial<TextLayer>): TextLayer =>
  ({
    id: "t",
    kind: "text",
    text: "11월 한정",
    x: 60,
    y: 200,
    width: 960,
    fontSize: 150,
    fill: "#ffffff",
    font: "heavy",
    fontWeight: "400",
    ...o,
  }) as TextLayer;

describe("출고 검수", () => {
  it("흰 글자에 흰 테두리면 테두리를 빼고 자간을 띄운다", () => {
    const r = shipCheck([bg, text({ stroke: "#ffffff", strokeWidth: 9 })], size);
    const t = r.layers[1] as TextLayer;
    expect(t.stroke).toBeUndefined();
    expect(t.letterSpacing).toBeGreaterThan(0);
    expect(r.fixed.some((f) => f.startsWith("테두리 뭉침"))).toBe(true);
  });

  it("글자색과 다른 색 테두리는 그대로 둔다", () => {
    const r = shipCheck([bg, text({ fill: "#ff6547", stroke: "#ffffff", strokeWidth: 6 })], size);
    expect((r.layers[1] as TextLayer).stroke).toBe("#ffffff");
  });

  it("바탕과 대비가 모자란 글자는 읽히는 색으로", () => {
    const r = shipCheck([bg, text({ text: "11.1 — 11.30", fontSize: 30, fill: "#1b2350" })], size);
    expect((r.layers[1] as TextLayer).fill).toBe("#ffffff");
    expect(r.after.counts.contrast).toBe(0);
  });

  it("화면 밖으로 나간 글자는 화면 안으로 (넘치면 줄임)", () => {
    const r = shipCheck(
      [bg, text({ text: "가".repeat(15), x: 400, width: 1000, fontSize: 80 })],
      size,
    );
    const t = r.layers[1] as TextLayer;
    expect(t.x + t.width).toBeLessThanOrEqual(size.width);
    expect(t.x).toBeGreaterThanOrEqual(0);
    expect(r.fixed.some((f) => f.startsWith("가장자리"))).toBe(true);
  });

  it("문제가 없으면 그대로", () => {
    const r = shipCheck([bg, text({})], size);
    expect(r.fixed).toEqual([]);
  });
});
