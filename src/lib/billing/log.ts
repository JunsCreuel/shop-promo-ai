/**
 * 결제 기록 남기기 (서버 로그).
 *
 * 비밀값(시크릿 키, 빌링키, customerKey, authKey, 카드 정보, 요청 본문 전체)은 절대 남기지 않는다.
 * 그래서 아래 정해진 칸만 받는다. 다른 값을 넘겨도 버린다.
 */

export interface BillingLogFields {
  shopId?: string;
  orderId?: string;
  /** 토스 오류 코드 등 */
  code?: string;
  httpStatus?: number | null;
  /** 결과 이름 (charged, declined ...) */
  result?: string;
  count?: number;
  /** 사람이 읽을 짧은 설명 (비밀값을 넣지 말 것) */
  detail?: string;
}

const ALLOWED_KEYS = new Set<keyof BillingLogFields>(["shopId", "orderId", "code", "httpStatus", "result", "count", "detail"]);

export function billingLog(level: "info" | "warn" | "error", event: string, fields: BillingLogFields = {}): void {
  const safe: Record<string, string | number | null> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (!ALLOWED_KEYS.has(key as keyof BillingLogFields) || value === undefined) continue;
    safe[key] = typeof value === "string" ? value.replace(/[\u0000-\u001F\u007F]/g, " ").slice(0, 160) : value;
  }
  console[level](`[billing] ${event}`, JSON.stringify(safe));
}
