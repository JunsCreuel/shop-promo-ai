/**
 * 가입부터 다운로드까지 단계 (2026-11-17, AGENT_SYNC P-004 퍼널 기록). 화면·서버·관리자 통계가 같이 쓴다.
 * 쿠키를 새로 심지 않는다: 로그인 전 단계는 횟수(hits)로, 로그인 뒤 단계는 사람 수(그날 uid 모음)로 센다. 관리자 계정은 세지 않는다.
 * 기록 위치: usage/{YYYY-MM-DD} 의 funnelHits.{단계} · funnelUsers.{단계}.{uid} (lib/admin/usage.ts)
 */

export const FUNNEL_STEPS = [
  { id: "landing", label: "첫 화면 방문", unit: "hits" },
  { id: "login", label: "로그인 화면", unit: "hits" },
  { id: "signup", label: "새 가입", unit: "users" },
  { id: "create", label: "만들기 화면", unit: "users" },
  { id: "analyze", label: "만들기 누름", unit: "users" },
  { id: "pick", label: "시안 고름", unit: "users" },
  { id: "download", label: "다운로드", unit: "users" },
] as const;
/** 줄 밖에서 따로 보는 단계 */
export const SIDE_STEPS = [{ id: "pricing", label: "요금제 화면", unit: "hits" }] as const;
/** 상담 신청 길: 첫 화면 방문 → 상담 버튼 누름 → 신청서 보냄 (모두 횟수) */
export const CONSULT_STEPS = [
  { id: "consult", label: "상담 버튼 누름", unit: "hits" },
  { id: "lead", label: "상담 신청", unit: "hits" },
] as const;

export type FunnelStep = (typeof FUNNEL_STEPS)[number]["id"] | (typeof SIDE_STEPS)[number]["id"] | (typeof CONSULT_STEPS)[number]["id"];
export const ALL_STEPS = [...FUNNEL_STEPS, ...SIDE_STEPS, ...CONSULT_STEPS].map((s) => s.id) as FunnelStep[];

/** 화면이 알리는 단계 (가입 · 만들기 누름 · 상담 신청은 서버가 직접 기록) */
export const CLIENT_STEPS = ["landing", "login", "pricing", "consult", "create", "pick", "download"] as const satisfies readonly FunnelStep[];
export type ClientStep = (typeof CLIENT_STEPS)[number];
/** 로그인하지 않아도 알릴 수 있는 단계 */
export const ANON_STEPS: readonly ClientStep[] = ["landing", "login", "pricing", "consult"];

export type FunnelDay = { hits: Partial<Record<FunnelStep, number>>; users: Partial<Record<FunnelStep, string[]>>; active: string[] };
export type FunnelRow = { id: FunnelStep; label: string; unit: "hits" | "users"; value: number; rate: number | null };

/**
 * 여러 날을 합쳐 단계마다 숫자 하나로. 횟수 단계는 더하고, 사람 단계는 기간 안 중복 없이 센다.
 * rate = 바로 앞 단계 대비 % (앞 단계가 0 이면 null)
 */
export function summarizeFunnel(days: FunnelDay[]): { rows: FunnelRow[]; side: FunnelRow[]; returning: number; activeUsers: number } {
  const value = (id: FunnelStep, unit: "hits" | "users") =>
    unit === "hits" ? days.reduce((n, d) => n + (d.hits[id] ?? 0), 0) : new Set(days.flatMap((d) => d.users[id] ?? [])).size;
  const rows: FunnelRow[] = [];
  for (const s of FUNNEL_STEPS) {
    const v = value(s.id, s.unit);
    const prev = rows[rows.length - 1];
    rows.push({ id: s.id, label: s.label, unit: s.unit, value: v, rate: prev && prev.value > 0 ? Math.round((v / prev.value) * 1000) / 10 : null });
  }
  const side = SIDE_STEPS.map((s) => ({ id: s.id, label: s.label, unit: s.unit, value: value(s.id, s.unit), rate: null }));
  // 다시 온 사람: 기간 안에 이틀 이상 무언가를 한 사람 (만들기 화면을 열었거나 크레딧을 쓴 날)
  const daysOf = new Map<string, number>();
  for (const d of days) for (const uid of new Set([...d.active, ...(d.users.create ?? [])])) daysOf.set(uid, (daysOf.get(uid) ?? 0) + 1);
  return { rows, side, returning: [...daysOf.values()].filter((n) => n >= 2).length, activeUsers: daysOf.size };
}

export type ConsultFunnel = { visits: number; clicks: number; leads: number; /** 방문 대비 신청 % (방문이 0 이면 null) */ rate: number | null };
/** 상담 신청 길 요약: 기간 안 첫 화면 방문 · 상담 버튼 누름 · 신청 횟수와 방문 대비 신청 비율 */
export function summarizeConsult(days: FunnelDay[]): ConsultFunnel {
  const sum = (id: FunnelStep) => days.reduce((n, d) => n + (d.hits[id] ?? 0), 0);
  const visits = sum("landing");
  const leads = sum("lead");
  return { visits, clicks: sum("consult"), leads, rate: visits > 0 ? Math.round((leads / visits) * 1000) / 10 : null };
}
