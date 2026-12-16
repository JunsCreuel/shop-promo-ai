import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { codeId, newCode, pairs, seal, unseal } from "./studioSeal";

describe("PROMO 스튜디오 연결 코드", () => {
  it("같은 코드로만 풀린다", () => {
    const code = newCode();
    const s = seal(code, "로그인 값");
    expect(unseal(code, s)).toBe("로그인 값");
    expect(() => unseal(newCode(), s)).toThrow();
    expect(JSON.stringify(s) + codeId(code)).not.toContain(code);
  });
  it("처음 보낸 challenge 의 짝만 받는다", () => {
    const verifier = newCode();
    expect(pairs(verifier, createHash("sha256").update(verifier).digest("base64url"))).toBe(true);
    expect(pairs(newCode(), createHash("sha256").update(verifier).digest("base64url"))).toBe(false);
    expect(pairs(verifier, "")).toBe(false);
  });
});
