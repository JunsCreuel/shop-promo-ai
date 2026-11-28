import { describe, expect, it } from "vitest";
import { pxSizeId, sizeById } from "../banner-editor/templates";
import { editPayload, type SplitResultLike } from "./splitEdit";

/**
 * 손님 화면 "수정" (2026-11-19 사용자 "포토샵 느낌으로 오브제를 집어 옮기고 글자도 넣고 지우되, 화질이 깨지면 안 된다"):
 * 결과 한 장을 원본 크기로 나눈 것을 기존 편집기로 연다. 편집기 판 크기 = 그림 원본 크기 그대로 (줄이거나 늘리지 않음).
 */
describe("원본 크기 판", () => {
  it("크기 이름 px-가로x세로 를 만들고 읽는다 (온라인 · 그 크기 그대로 다운로드)", () => {
    expect(pxSizeId(1529, 2048)).toBe("px-1529x2048");
    expect(sizeById("px-1529x2048")).toMatchObject({ id: "px-1529x2048", group: "online", mm: null, width: 1529, height: 2048 });
  });

  it("원래 크기 목록은 그대로 찾고, 이상한 크기는 없음", () => {
    expect(sizeById("a2")?.id).toBe("a2");
    expect(sizeById("px-10x10")).toBeNull();
    expect(sizeById("px-99999x2048")).toBeNull();
    expect(sizeById("nope")).toBeNull();
  });
});

describe("나눈 결과 → 편집 디자인", () => {
  const split: SplitResultLike = {
    w: 1529,
    h: 2048,
    plate: "data:image/webp;base64,AAAA",
    layers: [
      { label: "큰 제목", kind: "text", image: "data:image/webp;base64,BBBB", x: 300, y: 80, w: 954, h: 452 },
      { label: "유자 에이드 잔", kind: "object", image: "data:image/webp;base64,CCCC", x: 520, y: 600, w: 473, h: 1028 },
    ],
  };

  it("판 크기는 원본 그대로, 배경은 맨 아래 잠금, 물건 위에 글자", () => {
    const p = editPayload(split, "달빛 카페");
    expect(p.sizeId).toBe("px-1529x2048");
    expect(p.mode).toBe("editor");
    expect(p.layers.map((l) => l.id)).toEqual(["plate", "obj-1", "obj-0"]);
    expect(p.layers[0]).toMatchObject({ kind: "image", src: "data:image/webp;base64,AAAA", x: 0, y: 0, width: 1529, height: 2048, locked: true });
    // 오린 레이어는 원본 자리·크기 그대로 (늘리거나 줄이지 않음)
    expect(p.layers[1]).toMatchObject({ kind: "image", x: 520, y: 600, width: 473, height: 1028 });
    expect(p.layers[2]).toMatchObject({ x: 300, y: 80, width: 954, height: 452 });
  });

  // P-025 ③: 수정 화면 "글자 수정"이 쓸 조각 종류 · 글 내용 · 글씨 모양
  it("조각 종류 · 글 조각의 글 내용 · 글씨 모양을 남긴다", () => {
    const withText: SplitResultLike = { ...split, layers: [{ ...split.layers[0], text: "유자\n에이드", style: "round" }, split.layers[1]] };
    expect(editPayload(withText, "달빛 카페").meta).toMatchObject({ split: { kinds: { "obj-0": "text", "obj-1": "object" }, texts: { "obj-0": "유자\n에이드" }, styles: { "obj-0": "round" } } });
    expect(editPayload(split, "달빛 카페").meta).toMatchObject({ split: { texts: {}, styles: {} } });
  });

  it("제목은 가게 이름 · 수정, 빈 이름이면 우리 가게", () => {
    expect(editPayload(split, "달빛 카페").title).toBe("달빛 카페 · 수정");
    expect(editPayload(split, "").title).toBe("우리 가게 · 수정");
  });

  // P-016: 수정 화면 "이 크기로 다시 그리기"가 같은 글·기법으로 그리게 처음 결과 디자인과 시안 번호를 남긴다
  it("처음 결과 디자인과 시안 번호를 남긴다 (없으면 안 남김)", () => {
    expect(editPayload(split, "달빛 카페", { designId: "d1", slot: 2 }).meta).toMatchObject({ source: { designId: "d1", slot: 2 } });
    expect(editPayload(split, "달빛 카페").meta).not.toHaveProperty("source");
    expect(editPayload(split, "달빛 카페", null).meta).not.toHaveProperty("source");
  });
});
