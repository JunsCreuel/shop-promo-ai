import { randomBytes } from "node:crypto";

/**
 * 손님 오류 문구에 붙이는 오류 번호 (2026-11-19 사용자 "기술 스택을 알지 못하게").
 * 예전에는 "(원인 코드 invalid x-api-key)"처럼 내부 원인을 그대로 보여 줘 어떤 서비스를 쓰는지 단서가 됐다.
 * 이제 손님에게는 " (오류 번호 7K2Q9D)"만 보이고, 실제 원인은 같은 번호와 함께 서버 기록(Cloud Logging)에 남는다.
 * 원인이 없으면 빈 글 — 붙일 것이 없다.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function errorNote(where: string, cause: unknown): string {
  const text = cause === undefined || cause === null ? "" : String(cause).trim();
  if (!text) return "";
  const ref = Array.from(randomBytes(6), (b) => ALPHABET[b % ALPHABET.length]).join("");
  console.error(`[${where}] 오류 번호 ${ref}`, text.slice(0, 300));
  return ` (오류 번호 ${ref})`;
}
