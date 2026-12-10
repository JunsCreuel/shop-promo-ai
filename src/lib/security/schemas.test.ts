import { describe, expect, it } from "vitest";
import { deleteAccountBodySchema } from "./schemas";
import { cleanSingleLine, stripControlChars } from "./text";

describe("deleteAccountBodySchema", () => {
  it("확인 문구가 정확해야 한다", () => {
    expect(deleteAccountBodySchema.safeParse({ confirmText: "탈퇴합니다" }).success).toBe(true);
    expect(deleteAccountBodySchema.safeParse({ confirmText: "네" }).success).toBe(false);
  });
});

describe("text", () => {
  it("제어 문자·방향 바꾸기 글자 제거, 줄바꿈은 남김", () => {
    expect(stripControlChars("a\u0000b‮c\nd")).toBe("abc\nd");
    expect(cleanSingleLine(" a\n\tb ")).toBe("a b");
  });
});
