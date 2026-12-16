import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * PROMO 스튜디오(컴퓨터 프로그램) 연결에 쓰는 잠그기 · 풀기 (순수 함수).
 * 로그인 값은 한 번 쓰는 코드로 잠가서 둔다. 서버에는 코드의 해시만 남으므로 저장된 문서만으로는 풀 수 없다.
 */
export type Sealed = { data: string; iv: string; tag: string };

const sha = (v: string) => createHash("sha256").update(v).digest();
export const codeId = (code: string) => sha(`id:${code}`).toString("hex");
const keyOf = (code: string) => sha(`key:${code}`);

export const newCode = () => randomBytes(32).toString("base64url");

export function seal(code: string, plain: string): Sealed {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keyOf(code), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return { data: data.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64") };
}

export function unseal(code: string, s: Sealed): string {
  const d = createDecipheriv("aes-256-gcm", keyOf(code), Buffer.from(s.iv, "base64"));
  d.setAuthTag(Buffer.from(s.tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(s.data, "base64")), d.final()]).toString("utf8");
}

/** 프로그램이 처음에 보낸 challenge 와 나중에 보낸 verifier 가 짝인지 (코드를 가로채도 쓸 수 없게) */
export function pairs(verifier: string, challenge: string): boolean {
  const a = Buffer.from(createHash("sha256").update(verifier).digest("base64url"));
  const b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
}
