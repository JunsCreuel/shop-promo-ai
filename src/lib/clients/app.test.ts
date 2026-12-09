import { describe, expect, it } from "vitest";
import { INVITE_CODE, appOpen } from "./app";

describe("owner app", () => {
  it("opens to owners from APP_FROM (KST), managers always", () => {
    expect(appOpen(new Date("2026-12-09T14:59:00Z"), "owner")).toBe(false);
    expect(appOpen(new Date("2026-12-09T15:00:00Z"), "owner")).toBe(true);
    expect(appOpen(new Date("2026-12-01T00:00:00Z"), "manager")).toBe(true);
  });
  it("accepts only 16-char invite codes", () => {
    expect(INVITE_CODE.test("abcDEF123_-xyz12")).toBe(true);
    expect(INVITE_CODE.test("short")).toBe(false);
    expect(INVITE_CODE.test("abcDEF123_-xyz1/")).toBe(false);
  });
});
