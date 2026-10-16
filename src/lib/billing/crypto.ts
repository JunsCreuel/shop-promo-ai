import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * 빌링키 암호화 (AES-256-GCM). 빌링키는 이 모양으로만 Firestore 에 저장한다.
 *
 * - 열쇠: 환경 변수 BILLING_KEY_ENCRYPTION_KEY (32바이트를 base64 로, 만드는 법: `openssl rand -base64 32`)
 *   서버 전용 비밀값이다. NEXT_PUBLIC_ 을 붙이지 않는다.
 * - 저장 모양: "v1.<iv>.<tag>.<암호문>" (각 부분 base64url)
 * - 추가 인증 정보(AAD)로 가게 id 를 묶는다 → 다른 가게 문서로 암호문을 옮겨 붙이면 풀리지 않는다.
 * - 열쇠를 바꿀 때는 버전(v2)을 올리고 예전 열쇠로 풀어서 다시 암호화하는 작업이 필요하다 (아직 없음).
 */

const VERSION = "v1";
const IV_BYTES = 12;
const KEY_BYTES = 32;

export class BillingCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingCryptoError";
  }
}

/**
 * 환경 변수의 열쇠를 읽는다. 없거나 길이가 틀리면 null (→ 카드 결제를 켜지 않는다).
 * base64(표준·url) 32바이트 또는 64자리 16진수를 받는다.
 */
export function loadEncryptionKey(raw: string | undefined = process.env.BILLING_KEY_ENCRYPTION_KEY): Buffer | null {
  const value = raw?.trim();
  if (!value) return null;
  const decoded = /^[0-9a-fA-F]{64}$/.test(value) ? Buffer.from(value, "hex") : Buffer.from(value, "base64");
  return decoded.length === KEY_BYTES ? decoded : null;
}

/** 가게마다 다른 추가 인증 정보 */
export function billingKeyAad(shopId: string): string {
  return `billingKey:${shopId}`;
}

export function encryptSecret(plain: string, key: Buffer, aad: string): string {
  if (key.length !== KEY_BYTES) throw new BillingCryptoError("암호화 열쇠 길이가 맞지 않아요.");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function decryptSecret(token: string, key: Buffer, aad: string): string {
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) throw new BillingCryptoError("암호문 모양이 맞지 않아요.");
  const [, ivText, tagText, dataText] = parts;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivText, "base64url"));
    decipher.setAAD(Buffer.from(aad, "utf8"));
    decipher.setAuthTag(Buffer.from(tagText, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(dataText, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    // 열쇠가 다르거나 암호문이 바뀌었다 (원문·열쇠는 오류에 넣지 않는다)
    throw new BillingCryptoError("암호문을 풀 수 없어요.");
  }
}
