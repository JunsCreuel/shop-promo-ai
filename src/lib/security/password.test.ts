import { describe, expect, it } from "vitest";
import { passwordPolicyProblem } from "./password";

describe("passwordPolicyProblem", () => {
  it("10자 이상, 영문+숫자면 통과", () => {
    expect(passwordPolicyProblem("abcde12345")).toBeNull();
    expect(passwordPolicyProblem("Secure-pass-2026", "me@example.com")).toBeNull();
  });
  it("짧거나 너무 길면 거절", () => {
    expect(passwordPolicyProblem("abc123")).toContain("10자");
    expect(passwordPolicyProblem("a1".repeat(65))).toContain("128자");
  });
  it("영문만·숫자만이면 거절", () => {
    expect(passwordPolicyProblem("abcdefghijkl")).toContain("영문과 숫자");
    expect(passwordPolicyProblem("123456789012")).toContain("영문과 숫자");
  });
  it("이메일(또는 @ 앞부분)과 같으면 거절", () => {
    expect(passwordPolicyProblem("owner12345@example.com", "Owner12345@example.com")).toContain("이메일");
    expect(passwordPolicyProblem("owner12345", "owner12345@example.com")).toContain("이메일");
  });
});
