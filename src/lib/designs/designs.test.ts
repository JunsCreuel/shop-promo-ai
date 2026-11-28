import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({ db: {}, auth: {}, bucket: {}, adminApp: {} }));

const { hqName } = await import("./designs");

/**
 * P-004 다운로드 합성 (2026-11-25): 인쇄용 고화질 파일은 늘 .hq.jpg 로 저장돼 누끼 층(투명 WebP)의 투명이 사라졌다.
 * 투명한 사진은 .hq.png (예전에 잘못 만든 .hq.jpg 는 다시 쓰지 않음), 나머지는 그대로 .hq.jpg.
 */
describe("인쇄용 고화질 파일 이름", () => {
  it("불투명 사진은 .hq.jpg", () => {
    expect(hqName("0123456789abcdef.jpg")).toBe("0123456789abcdef.hq.jpg");
    expect(hqName("0123456789abcdef.webp")).toBe("0123456789abcdef.hq.jpg");
  });
  it("투명한 사진(누끼 층)은 .hq.png", () => {
    expect(hqName("0123456789abcdef.webp", true)).toBe("0123456789abcdef.hq.png");
    expect(hqName("0123456789abcdef.png", true)).toBe("0123456789abcdef.hq.png");
  });
});

/** P-008 인쇄용 고화질 한 장: 합친 그림 내용으로 이름을 정한다 (같은 그림이면 다시 키우지 않음) */
describe("합친 고화질 파일 이름", () => {
  it("내용이 같으면 같은 이름, 다르면 다른 이름 (16자리 + .hq.jpg, 사진 주소 규칙에 맞음)", async () => {
    const { mergedHqName } = await import("./designs");
    const a = mergedHqName(Buffer.from("same"));
    expect(a).toMatch(/^[a-f0-9]{16}\.hq\.jpg$/);
    expect(mergedHqName(Buffer.from("same"))).toBe(a);
    expect(mergedHqName(Buffer.from("other"))).not.toBe(a);
  });
});

// P-016 구조 2 (2026-11-28 대표 승인 "디자인 하나 = 기록 하나"): 수정 사본은 원본이 있으면 목록에서 숨는다
describe("내 디자인 목록 — 사본 숨기기", () => {
  it("원본이 목록에 있는 사본만 숨기고, 원본이 지워진 사본은 보인다", async () => {
    const { visibleDesigns } = await import("./designs");
    const rows = [{ id: "orig01" }, { id: "copy01", parent: "orig01" }, { id: "copy02", parent: "gone01" }];
    expect(visibleDesigns(rows).map((r) => r.id)).toEqual(["orig01", "copy02"]);
    expect(visibleDesigns(rows).some((r) => "parent" in r)).toBe(false);
  });
});
