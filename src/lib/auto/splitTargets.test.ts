import { describe, expect, it } from "vitest";
import { MAX_TARGETS, parseTargets, toPixelBox } from "./splitTargets";

/**
 * 원본 크기로 나누기 시험 (2026-11-19 사용자 "포토샵 느낌으로 옮기고 고치되 화질이 깨지면 안 된다"):
 * 그림을 읽는 쪽이 고른 "옮길 것" 목록(이름·종류·오릴 말·네모 0~1000)을 너그럽게 받아 정리하고, 네모를 원본 픽셀로 바꾼다.
 */
describe("옮길 것 목록 정리", () => {
  it("틀린 칸·작은 네모·이상한 종류는 버리고, 최대 개수까지만", () => {
    const raw = {
      targets: [
        { label: "치킨 바구니", kind: "object", prompt: "fried chicken basket", box: [400, 380, 960, 820] },
        { label: "큰 제목", kind: "text", prompt: "text", box: [40, 60, 420, 520] },
        { label: "콜라", kind: "object", prompt: "cola bottle", box: [800, 250, 700, 600] }, // 거꾸로 된 네모 → 고쳐서 받음
        { label: "", kind: "object", prompt: "x", box: [0, 0, 100, 100] }, // 이름 없음
        { label: "점", kind: "object", prompt: "dot", box: [10, 10, 14, 14] }, // 너무 작음
        { label: "이상", kind: "shape", prompt: "y", box: [0, 0, 500, 500] }, // 종류 틀림
        { label: "숫자 아님", kind: "object", prompt: "z", box: ["a", 0, 1, 2] },
      ],
    };
    const t = parseTargets(raw);
    expect(t.map((x) => x.label)).toEqual(["치킨 바구니", "큰 제목", "콜라"]);
    expect(t[2].box).toEqual([700, 250, 800, 600]);
    expect(t[1].kind).toBe("text");
  });

  it(`최대 ${MAX_TARGETS}개, 이름·오릴 말 길이 제한`, () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ label: `물건${i}`.repeat(10), kind: "object", prompt: "thing ".repeat(40), box: [0, 0, 500, 500] }));
    const t = parseTargets({ targets: many });
    expect(t).toHaveLength(MAX_TARGETS);
    expect(t[0].label.length).toBeLessThanOrEqual(20);
    expect(t[0].prompt.length).toBeLessThanOrEqual(60);
  });

  it("형식이 아예 틀리면 빈 목록", () => {
    expect(parseTargets(null)).toEqual([]);
    expect(parseTargets({ targets: "x" })).toEqual([]);
  });

  it("0~1000 네모 → 원본 픽셀 네모 (여유를 두고 그림 밖으로 안 나가게)", () => {
    expect(toPixelBox([100, 200, 500, 600], 1529, 2048, 0)).toEqual({ x0: 153, y0: 410, x1: 765, y1: 1229 });
    expect(toPixelBox([0, 0, 1000, 1000], 1529, 2048, 0.05)).toEqual({ x0: 0, y0: 0, x1: 1529, y1: 2048 });
    // 여유 5% = 네모 너비·높이의 5% 씩 바깥으로
    expect(toPixelBox([400, 400, 600, 600], 1000, 1000, 0.05)).toEqual({ x0: 390, y0: 390, x1: 610, y1: 610 });
  });
});
