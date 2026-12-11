import type { PlanItem } from "@/lib/clients/plan";

/**
 * PROMO 매니저가 먼저 거는 말 (홍보 담당자처럼 때가 되면 알림). 순수 값 — 서버 nudgeRun 이 하루 한 번 가게마다 부른다.
 * - 홍보 달력 제안 날짜가 사흘 안으로 다가오면 그 제안을 한 번 알린다.
 * - 그런 제안이 없어도 이레 넘게 아무 알림이 없었고 남은 제안이 있으면 가장 가까운 것을 알린다.
 * - 알림은 한국 시간 오전 10시 ~ 오후 8시에만, 가게마다 하루 한 번.
 */
export const NUDGE_SOON_DAYS = 3;
export const NUDGE_QUIET_DAYS = 7;
export const NUDGE_HOURS = { from: 10, to: 20 } as const;

const DAY_MS = 24 * 3600_000;
const kst = (d: Date) => new Date(d.getTime() + 9 * 3600_000);

/** "12월 15일" · "12월 15일(월)" → 그 해 그날 (한국 시간 0시의 UTC). "12월 셋째 주"처럼 날짜가 없으면 null */
export function planDate(when: string, now: Date): Date | null {
  const m = when.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (!m) return null;
  const month = Number(m[1]);
  const day = Number(m[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const k = kst(now);
  let year = k.getUTCFullYear();
  // 12월에 "1월 3일" 제안이면 다음 해
  if (month < k.getUTCMonth() + 1 - 6) year += 1;
  return new Date(Date.UTC(year, month - 1, day) - 9 * 3600_000);
}

/** 오늘(한국 시간 0시) 부터 그날까지 며칠 */
export function daysUntil(target: Date, now: Date): number {
  const k = kst(now);
  const today = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()) - 9 * 3600_000;
  return Math.round((target.getTime() - today) / DAY_MS);
}

export const inNudgeHours = (now: Date) => {
  const h = kst(now).getUTCHours();
  return h >= NUDGE_HOURS.from && h < NUDGE_HOURS.to;
};

/** 받침이 있으면 "을", 없으면 "를" (따옴표 · 괄호 뒤 글자로 판단) */
export function eulReul(word: string): string {
  const ch = word.replace(/["')\]\s]+$/, "").slice(-1);
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return "을(를)";
  return code % 28 ? "을" : "를";
}

export type Nudge = { item: PlanItem; text: string };

/**
 * 오늘 이 가게에 알릴 제안 하나 (없으면 null).
 * nudged = 이미 알린 제안 키("2026-12:p1"), lastAt = 마지막 알림 때 (ISO, 없으면 빈 글)
 */
export function pickNudge(
  month: string,
  items: readonly PlanItem[],
  now: Date,
  nudged: readonly string[],
  lastAt: string,
): Nudge | null {
  const open = items
    .filter((it) => it.status === "suggested" && !nudged.includes(`${month}:${it.id}`))
    .map((it) => ({ it, d: planDate(it.when, now) }))
    .map((x) => ({ ...x, left: x.d ? daysUntil(x.d, now) : null }))
    .filter((x) => x.left === null || x.left >= 0);
  const soon = open
    .filter((x) => x.left !== null && x.left <= NUDGE_SOON_DAYS)
    .sort((a, b) => (a.left ?? 0) - (b.left ?? 0))[0];
  const quiet = !lastAt || now.getTime() - Date.parse(lastAt) >= NUDGE_QUIET_DAYS * DAY_MS;
  const pick =
    soon ?? (quiet ? open.sort((a, b) => (a.left ?? 99) - (b.left ?? 99))[0] : undefined);
  if (!pick) return null;
  const it = pick.it;
  const lead = pick.left === 0 ? "오늘은" : pick.left === 1 ? "내일은" : `${it.when}은`;
  const text =
    pick.left !== null && pick.left <= NUDGE_SOON_DAYS
      ? `${lead} ${it.kind} "${it.title}"${eulReul(it.title)} 준비할 때예요. 홍보물을 만들어 볼까요?`
      : `다음 홍보로 ${it.when} ${it.kind} "${it.title}"${eulReul(it.title)} 준비해 볼까요?`;
  return { item: it, text };
}
