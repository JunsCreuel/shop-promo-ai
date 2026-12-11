/**
 * 가게별 일한 시간 기록: 이번 달 그 가게 일 중 사람(담당자)이 한 것과 PROMO 가 대신한 것.
 * 일은 건수로 세고, 한 건을 사람이 했으면 걸렸을 기준 시간(분)을 곱해 비교한다. 기준 시간은 이 표 한 곳.
 * 앱 밖에서 한 일(전화 · 방문 · 직접 올리기)은 담당자가 분을 적어 더한다.
 */
export const WORK_KINDS = {
  answer: { who: "promo", label: "사장님 말 응대", minutes: 5 },
  understand: { who: "promo", label: "요청 정리 (제작 · 수정 · 확정 · 정보 변경)", minutes: 5 },
  plan: { who: "promo", label: "이번 달 홍보 계획", minutes: 30 },
  draw: { who: "promo", label: "홍보물 시안 제작", minutes: 60 },
  order: { who: "staff", label: "제작 주문 넣기", minutes: 5 },
  send: { who: "staff", label: "시안 골라 보내기", minutes: 3 },
  reply: { who: "staff", label: "담당자 답", minutes: 3 },
} as const;

export type WorkKind = keyof typeof WORK_KINDS;
export const WORK_KIND_IDS = Object.keys(WORK_KINDS) as WorkKind[];
export const MANUAL_MAX_MINUTES = 600;
export const MANUAL_WHAT_MAX = 60;

export type ManualWork = { at: string; what: string; minutes: number };
export type WorkMonth = {
  month: string;
  counts: Partial<Record<WorkKind, number>>;
  manual: ManualWork[];
};
export type WorkLine = { label: string; who: "promo" | "staff"; count: number; minutes: number };
export type WorkSummary = { staff: number; promo: number; ratio: number; lines: WorkLine[] };

const count = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;

/** 저장된 문서 → 기록 (모르는 칸 · 이상한 값은 버림) */
export function cleanWork(month: string, raw: unknown): WorkMonth {
  const d = (raw && typeof raw === "object" ? raw : {}) as {
    counts?: Record<string, unknown>;
    manual?: unknown;
  };
  const counts: Partial<Record<WorkKind, number>> = {};
  for (const k of WORK_KIND_IDS) {
    const n = count(d.counts?.[k]);
    if (n) counts[k] = n;
  }
  const manual = (Array.isArray(d.manual) ? d.manual : [])
    .map((m) => m as Partial<ManualWork>)
    .filter((m) => typeof m.what === "string" && m.what.trim() && count(m.minutes) > 0)
    .map((m) => ({
      at: String(m.at ?? ""),
      what: String(m.what).trim().slice(0, MANUAL_WHAT_MAX),
      minutes: Math.min(count(m.minutes), MANUAL_MAX_MINUTES),
    }));
  return { month, counts, manual };
}

/** 사람 분 · PROMO 분 · PROMO 가 대신한 비율(0~100, 정수) · 줄별 내역 */
export function workSummary(w: WorkMonth): WorkSummary {
  const lines: WorkLine[] = WORK_KIND_IDS.filter((k) => w.counts[k]).map((k) => {
    const kind = WORK_KINDS[k];
    const n = w.counts[k] ?? 0;
    return { label: kind.label, who: kind.who, count: n, minutes: n * kind.minutes };
  });
  for (const m of w.manual)
    lines.push({ label: m.what, who: "staff", count: 1, minutes: m.minutes });
  const staff = lines.filter((l) => l.who === "staff").reduce((s, l) => s + l.minutes, 0);
  const promo = lines.filter((l) => l.who === "promo").reduce((s, l) => s + l.minutes, 0);
  const ratio = staff + promo ? Math.round((promo / (staff + promo)) * 100) : 0;
  return { staff, promo, ratio, lines };
}

/** 90 → "1시간 30분", 45 → "45분" */
export function hoursText(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? (m ? `${h}시간 ${m}분` : `${h}시간`) : `${m}분`;
}
