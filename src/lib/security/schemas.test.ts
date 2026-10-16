import { describe, expect, it } from "vitest";
import { deleteAccountBodySchema, signupBodySchema } from "./schemas";
import { cleanSingleLine, stripControlChars } from "./text";

const valid = {
  email: "  Owner@Example.com ",
  password: "Secure-pass-2026",
  name: " 박지은\u0000 ",
  phone: "010-1234-5678",
  consents: { terms: true, privacy: true, marketing: false },
};

describe("signupBodySchema", () => {
  it("이메일은 소문자·trim, 이름은 제어 문자 제거", () => {
    const parsed = signupBodySchema.parse(valid);
    expect(parsed.email).toBe("owner@example.com");
    expect(parsed.name).toBe("박지은");
  });
  it("필수 동의가 없으면 거절", () => {
    expect(signupBodySchema.safeParse({ ...valid, consents: { terms: true, privacy: false } }).success).toBe(false);
    expect(signupBodySchema.safeParse({ ...valid, consents: undefined }).success).toBe(false);
  });
  it("이메일 형식·전화번호 형식", () => {
    expect(signupBodySchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
    expect(signupBodySchema.safeParse({ ...valid, phone: "<script>" }).success).toBe(false);
  });
  it("모르는 필드(role 등)는 버린다", () => {
    const parsed = signupBodySchema.parse({ ...valid, role: "manager", uid: "x" }) as Record<string, unknown>;
    expect(parsed.role).toBeUndefined();
    expect(parsed.uid).toBeUndefined();
  });
});

describe("deleteAccountBodySchema", () => {
  it("확인 문구가 정확해야 한다", () => {
    expect(deleteAccountBodySchema.safeParse({ password: "x", confirmText: "탈퇴합니다" }).success).toBe(true);
    expect(deleteAccountBodySchema.safeParse({ password: "x", confirmText: "네" }).success).toBe(false);
  });
});

describe("text", () => {
  it("제어 문자·방향 바꾸기 글자 제거, 줄바꿈은 남김", () => {
    expect(stripControlChars("a\u0000b‮c\nd")).toBe("abc\nd");
    expect(cleanSingleLine(" a\n\tb ")).toBe("a b");
  });
});
