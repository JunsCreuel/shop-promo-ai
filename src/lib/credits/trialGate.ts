import { createHash } from "node:crypto";

/**
 * 무료 체험 반복 막기 (2026-11-19 보안 점검, 사용자 선택 ①+②). 계산만 — 저장은 credits.ts settleTrialOnLogin.
 * ① 같은 인터넷 연결(IP)에서는 하루 TRIAL_PER_IP_PER_DAY 계정까지만 무료 체험 크레딧. 그 뒤 가입은 되지만 체험은 "기다림"
 * ② 무료 체험은 하루 전체 TRIAL_PER_DAY 건까지 (최악 손실 고정: 100건 × 약 506원 ≈ 5만원/일)
 * 기다리는 계정은 다음 로그인 때 다시 본다 — 바쁜 날 막힌 손님이 다음 날 받을 수 있게.
 * 문서 = trialGate/{한국 날짜} 하루 하나. IP 는 그대로 두지 않고 짧은 해시 열쇠로만.
 */
export const TRIAL_PER_IP_PER_DAY = 3;
export const TRIAL_PER_DAY = 100;

/** ips[열쇠] = { s: 그날 이 연결에서 새로 가입한 수, g: 그날 이 연결에서 체험을 받은 수 } */
export type GateState = {
  granted: number;
  ips: Record<string, { s: number; g: number }>;
  denied: { ip: number; daily: number };
};
export type TrialDecision =
  { grant: true; next: GateState } | { grant: false; reason: "ip" | "daily"; next: GateState };

export const emptyGate = (): GateState => ({ granted: 0, ips: {}, denied: { ip: 0, daily: 0 } });

export function ipKey(ip: string): string {
  return createHash("sha256").update(`promo-trial:${ip}`).digest("hex").slice(0, 16);
}

/** 저장된 문서를 너그럽게 읽는다 (빠지거나 틀린 칸은 0) */
export function readGate(raw: unknown): GateState {
  const d = (raw ?? {}) as Partial<GateState>;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
  const ips: GateState["ips"] = {};
  for (const [k, v] of Object.entries(d.ips ?? {}))
    ips[k] = { s: n((v as { s?: unknown })?.s), g: n((v as { g?: unknown })?.g) };
  return { granted: n(d.granted), ips, denied: { ip: n(d.denied?.ip), daily: n(d.denied?.daily) } };
}

/** signup = 새로 가입한 계정인지 (기다리던 계정이 다시 온 것이면 가입 수를 늘리지 않는다) */
export function decideTrial(state: GateState, key: string, signup: boolean): TrialDecision {
  const cur = state.ips[key] ?? { s: 0, g: 0 };
  const s = cur.s + (signup ? 1 : 0);
  const reason =
    cur.g >= TRIAL_PER_IP_PER_DAY ? "ip" : state.granted >= TRIAL_PER_DAY ? "daily" : null;
  if (reason) {
    const next = {
      ...state,
      ips: { ...state.ips, [key]: { s, g: cur.g } },
      denied: { ...state.denied, [reason]: state.denied[reason] + 1 },
    };
    return { grant: false, reason, next };
  }
  return {
    grant: true,
    next: {
      ...state,
      granted: state.granted + 1,
      ips: { ...state.ips, [key]: { s, g: cur.g + 1 } },
    },
  };
}

/** 크레딧이 모자랄 때 손님에게 보일 문구 (체험을 기다리는 계정이면 마감) */
export function outOfCreditsMessage(trial: unknown): string {
  return trial === "waiting" ? "오늘 무료 체험이 마감됐어요." : "이용 횟수를 모두 사용했습니다.";
}

/** 크레딧 문서의 체험 상태 → 화면에 내려 줄 값 (P-008 팀장 결정 12-5 의 2: "다 씀"과 "하루 상한으로 대기"를 가르게) */
export function trialStateOf(raw: unknown): "granted" | "waiting" | undefined {
  return raw === "granted" || raw === "waiting" ? raw : undefined;
}

/** 관리자 통계: 오늘 받음 · 막힌 횟수(연결 · 마감) · 새 가입 · 같은 연결에서 2번 이상 가입한 곳 · 한 연결 최대 가입 */
export function summarizeGate(s: GateState) {
  const counts = Object.values(s.ips).map((v) => v.s);
  return {
    granted: s.granted,
    deniedIp: s.denied.ip,
    deniedDaily: s.denied.daily,
    signups: counts.reduce((a, b) => a + b, 0),
    multiIps: counts.filter((c) => c >= 2).length,
    maxPerIp: counts.reduce((a, b) => Math.max(a, b), 0),
  };
}
