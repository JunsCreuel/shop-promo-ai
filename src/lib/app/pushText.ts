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
  return tickets.flatMap((t, i) => (t?.status === "error" && t.details?.error === "DeviceNotRegistered" ? [i] : []));
}
