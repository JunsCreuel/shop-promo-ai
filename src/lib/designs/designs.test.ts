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
