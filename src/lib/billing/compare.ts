import { createHash, timingSafeEqual } from "node:crypto";

/**
 * 비밀값 비교: 길이가 달라도 걸리는 시간이 같도록 해시끼리 timingSafeEqual 로 비교한다.
 * (customerKey·checkout id·예약 작업 비밀값 비교에 쓴다)
 */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a, "utf8").digest();
  const hb = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(ha, hb);
}
