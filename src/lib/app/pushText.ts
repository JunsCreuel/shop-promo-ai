/** 사장님 앱 알림 (순수 함수 — 시험용) */

/** Expo 푸시 토큰 꼴 */
export const PUSH_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,80}\]$/;

/** 알림 한 줄: 길면 자르고 줄바꿈은 띄어쓰기로 */
export function pushBody(text: string, max = 90): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

type Ticket = { status?: string; details?: { error?: string } };

/** 보낸 결과에서 "앱을 지워 더는 못 받는" 주소의 순번 */
export function goneTokens(tickets: Ticket[]): number[] {
  return tickets.flatMap((t, i) =>
    t?.status === "error" && t.details?.error === "DeviceNotRegistered" ? [i] : [],
  );
}

/** 알림 주소는 개인정보처리방침에 항목을 더해 공고한 뒤 PUSH_FROM 부터 받는다 (서버는 그 전에 받지 않고 보내지 않음) */
export const PUSH_ANNOUNCED = "2026-12-09";
export const PUSH_FROM = "2026-12-16";
export const pushOpen = (now: Date) => now.getTime() >= Date.parse(`${PUSH_FROM}T00:00:00+09:00`);
export const PUSH_ITEMS = "알림 주소(휴대폰 앱이 알림을 받으려고 만든 기기 알림 토큰)";
export const PUSH_KEEP =
  "이 휴대폰의 연결을 끊거나 앱을 지워 알림이 닿지 않게 되면 바로, 늦어도 관리 서비스 계약이 끝날 때";
