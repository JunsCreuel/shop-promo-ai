import { describe, expect, it, vi } from "vitest";
import { errorNote } from "./errorRef";

/**
 * 손님 오류 문구에 내부 원인(예: "invalid x-api-key", "auth/insufficient-permission", "empty")을 그대로 보여 주면
 * 어떤 서비스·기술을 쓰는지 단서가 된다 (2026-11-19 사용자 "기술 스택을 알지 못하게").
 * → 손님에게는 오류 번호만, 실제 원인은 그 번호와 함께 서버 기록에만.
 */
describe("오류 번호", () => {
  it("손님 문구에는 번호만 (원인 글자는 없음)", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const note = errorNote("auto/full", "401 invalid x-api-key");
    expect(note).toMatch(/^ \(오류 번호 [A-Z0-9]{6}\)$/);
    expect(note).not.toContain("x-api-key");
    log.mockRestore();
  });
  it("서버 기록에는 같은 번호와 실제 원인", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const note = errorNote("auth/session", "auth/insufficient-permission");
    const ref = note.match(/[A-Z0-9]{6}/)?.[0] ?? "";
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining(ref),
      expect.stringContaining("auth/insufficient-permission"),
    );
    log.mockRestore();
  });
  it("원인이 없으면 빈 글 (번호도 안 붙임)", () => {
    expect(errorNote("auto/edit", "")).toBe("");
    expect(errorNote("auto/edit", undefined)).toBe("");
  });
});
