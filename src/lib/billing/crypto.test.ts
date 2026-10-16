import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { BillingCryptoError, billingKeyAad, decryptSecret, encryptSecret, loadEncryptionKey } from "./crypto";

describe("빌링키 암호화 (AES-256-GCM)", () => {
  const key = randomBytes(32);
  const secret = "Z_t5vOvQxrj4499PeiJcjen28-V2RyqgYTwN44Rdzk0=";

  it("암호화했다가 다시 풀면 원래 값", () => {
    const token = encryptSecret(secret, key, billingKeyAad("shop1"));
    expect(token.startsWith("v1.")).toBe(true);
    expect(token).not.toContain(secret);
    expect(decryptSecret(token, key, billingKeyAad("shop1"))).toBe(secret);
  });

  it("같은 값도 매번 다른 암호문 (iv 무작위)", () => {
    expect(encryptSecret(secret, key, "a")).not.toBe(encryptSecret(secret, key, "a"));
  });

  it("다른 가게 문서로 옮긴 암호문은 풀리지 않는다 (AAD)", () => {
    const token = encryptSecret(secret, key, billingKeyAad("shop1"));
    expect(() => decryptSecret(token, key, billingKeyAad("shop2"))).toThrow(BillingCryptoError);
  });

  it("열쇠가 다르거나 암호문이 바뀌면 풀리지 않는다", () => {
    const token = encryptSecret(secret, key, "aad");
    expect(() => decryptSecret(token, randomBytes(32), "aad")).toThrow(BillingCryptoError);
    const parts = token.split(".");
    const data = Buffer.from(parts[3], "base64url");
    data[0] ^= 0xff;
    const tampered = [parts[0], parts[1], parts[2], data.toString("base64url")].join(".");
    expect(() => decryptSecret(tampered, key, "aad")).toThrow(BillingCryptoError);
    expect(() => decryptSecret("garbage", key, "aad")).toThrow(BillingCryptoError);
  });

  it("오류 문장에 원문이나 열쇠가 들어가지 않는다", () => {
    const token = encryptSecret(secret, key, "aad");
    try {
      decryptSecret(token, randomBytes(32), "aad");
    } catch (err) {
      expect(String(err)).not.toContain(secret);
      expect(String(err)).not.toContain(key.toString("base64"));
    }
  });

  it("열쇠 읽기: base64 32바이트 / 16진수 64자리만, 나머지는 null", () => {
    expect(loadEncryptionKey(key.toString("base64"))?.equals(key)).toBe(true);
    expect(loadEncryptionKey(key.toString("hex"))?.equals(key)).toBe(true);
    expect(loadEncryptionKey(undefined)).toBeNull();
    expect(loadEncryptionKey("")).toBeNull();
    expect(loadEncryptionKey("short")).toBeNull();
    expect(loadEncryptionKey(randomBytes(16).toString("base64"))).toBeNull();
  });
});
