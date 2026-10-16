import { describe, expect, it } from "vitest";
import { authErrorCode, authErrorMessage } from "./errors";

describe("authErrorMessage", () => {
  it("알려진 오류는 한국어 문장으로", () => {
    expect(authErrorMessage("auth/invalid-credential")).toBe("이메일 또는 비밀번호가 맞지 않아요.");
    expect(authErrorMessage("auth/email-already-in-use")).toContain("이미 가입된");
  });
  it("모르는 오류는 기본 문장", () => {
    expect(authErrorMessage("auth/unknown")).toContain("잠시 후");
    expect(authErrorMessage(null)).toContain("잠시 후");
  });
  it("오류 객체에서 code 를 꺼낸다", () => {
    expect(authErrorCode({ code: "auth/weak-password" })).toBe("auth/weak-password");
    expect(authErrorCode(new Error("x"))).toBeNull();
  });
});
