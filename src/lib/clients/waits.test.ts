import { describe, expect, it } from "vitest";
import { waitsForStaff } from "./clients";

describe("waitsForStaff", () => {
  it("사장님 말 뒤에 담당자가 보지 않았으면 새 말", () => {
    expect(
      waitsForStaff({ ownerAt: "2026-12-09T10:00:00.000Z", seenAt: "2026-12-09T09:00:00.000Z" }),
    ).toBe(true);
    expect(waitsForStaff({ ownerAt: "2026-12-09T10:00:00.000Z" })).toBe(true);
  });
  it("본 뒤이거나 사장님 말이 없으면 아님", () => {
    expect(
      waitsForStaff({ ownerAt: "2026-12-09T10:00:00.000Z", seenAt: "2026-12-09T10:05:00.000Z" }),
    ).toBe(false);
    expect(waitsForStaff({ seenAt: "2026-12-09T10:05:00.000Z" })).toBe(false);
    expect(waitsForStaff({})).toBe(false);
  });
});
