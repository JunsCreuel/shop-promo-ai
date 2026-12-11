import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { kstDate } from "@/lib/utils/time";
import type { SessionUser } from "@/lib/types";
import { ALL_STEPS, type FunnelDay, type FunnelStep } from "./funnelSteps";
import { meterBucket, type CostBucket, type CostOutcome } from "./costStats";
import type { Meter } from "@/lib/auto/costMeter";

/**
 * 관리자 통계용 사용 기록 (2026-10-26). 하루 한 문서 usage/{YYYY-MM-DD, 한국 시간}:
 *   actions.{작업} 손님이 쓴 횟수 · staff.{작업} 관리자가 쓴 횟수 · refunds.{작업} 실패해서 돌려준 횟수
 *   credits 손님이 쓴 크레딧 · active.{uid} 그날 무언가를 한 손님 · industries.{업종} 분석한 가게 업종
 *   review.{ready|fix|unknown} 디자인 검수 판정 (받은 그림 그대로 상용 가능 / 손볼 곳 있음 / 판정 없음) · flaws.{종류} 검수가 찾은 문제 종류 (관리자 포함, 2026-11-12)
 *   ms.{작업} 걸린 시간 합(밀리초) · msN.{작업} 잰 횟수 (관리자 포함: 어느 단계가 느린지 실제 숫자로 보려고, 2026-11-10)
 *   funnelHits.{단계} 단계 횟수 · funnelUsers.{단계}.{uid} 그 단계를 지난 손님 (가입부터 다운로드까지, 2026-11-17 P-004, 단계는 funnelSteps.ts)
 *   cost.{analyze|full}.{칸} · costLook.{디자인}.{칸} 실제 원가 (원가 계량기, 관리자 포함, 2026-11-24, 칸은 costStats.ts COST_FIELDS)
 * 기록이 실패해도 본 작업은 그대로 진행한다 (await 하지 않아도 되게 오류를 삼킨다).
 */

const USAGE = "usage";

function dayRef(date = new Date()) {
  return db.collection(USAGE).doc(kstDate(date));
}

/** 작업 1번 기록 (크레딧을 뺀 직후·쿠폰으로 무료일 때도) */
export async function recordUsage(user: SessionUser, action: string, credits = 0): Promise<void> {
  try {
    const staff = user.role === "manager";
    await dayRef().set(
      staff
        ? { staff: { [action]: FieldValue.increment(1) } }
        : {
            actions: { [action]: FieldValue.increment(1) },
            credits: FieldValue.increment(credits),
            active: { [user.uid]: true },
          },
      { merge: true },
    );
  } catch (err) {
    console.warn("[usage] 기록 실패", action, err instanceof Error ? err.message : "");
  }
}

/** 로그인 전 손님의 작업 1번 (P-023 문답 읽기, 2026-12-01 손님에게 엶) — 누구인지는 남기지 않고 횟수만 */
export async function recordAnonUsage(action: string): Promise<void> {
  try {
    await dayRef().set({ actions: { [action]: FieldValue.increment(1) } }, { merge: true });
  } catch (err) {
    console.warn("[usage] 기록 실패", action, err instanceof Error ? err.message : "");
  }
}

/** AI 가 실패해서 크레딧을 돌려줬을 때 */
export async function recordRefund(user: SessionUser, action: string, credits = 0): Promise<void> {
  if (user.role === "manager") return;
  try {
    await dayRef().set(
      { refunds: { [action]: FieldValue.increment(1) }, credits: FieldValue.increment(-credits) },
      { merge: true },
    );
  } catch {
    // 통계용이라 무시
  }
}

/** AI 작업 한 번에 걸린 시간 (성공한 것만) */
export async function recordTime(action: string, ms: number): Promise<void> {
  if (!Number.isFinite(ms) || ms <= 0) return;
  try {
    await dayRef().set(
      {
        ms: { [action]: FieldValue.increment(Math.round(ms)) },
        msN: { [action]: FieldValue.increment(1) },
      },
      { merge: true },
    );
  } catch {
    // 통계용이라 무시
  }
}

/**
 * 조잡한 AI 디자인 신호 검사 한 칸 (자동 검사 1단계, 2026-12-08 — lib/auto/tells.ts). 글자 검사를 통과해 손님에게 간 시안만.
 * tells.n = 검사한 칸 · tells.flag = 두 개 넘게 걸린 칸 · tells.{신호} = 그 신호가 걸린 칸 / tellLook.{디자인}.{n|flag} = 디자인별
 */
export async function recordTells(tells: readonly string[], look?: string): Promise<void> {
  const key = (look ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 30);
  const flag = tells.length >= 2 ? 1 : 0;
  const write = dayRef()
    .set(
      {
        tells: {
          n: FieldValue.increment(1),
          flag: FieldValue.increment(flag),
          ...Object.fromEntries(tells.slice(0, 8).map((t) => [t, FieldValue.increment(1)])),
        },
        ...(key
          ? {
              tellLook: { [key]: { n: FieldValue.increment(1), flag: FieldValue.increment(flag) } },
            }
          : {}),
      },
      { merge: true },
    )
    .catch(() => undefined); // 통계용이라 무시
  await Promise.race([write, new Promise((ok) => setTimeout(ok, FUNNEL_WAIT_MS))]);
}

/** 디자인 검수 판정 한 건 (자동화 루프의 통과 기준을 정하려고 쌓는다) */
export async function recordReview(ready: boolean | null, flaws: string[]): Promise<void> {
  try {
    await dayRef().set(
      {
        review: { [ready === null ? "unknown" : ready ? "ready" : "fix"]: FieldValue.increment(1) },
        ...(flaws.length
          ? {
              flaws: Object.fromEntries(flaws.slice(0, 6).map((f) => [f, FieldValue.increment(1)])),
            }
          : {}),
      },
      { merge: true },
    );
  } catch {
    // 통계용이라 무시
  }
}

/** 분석한 가게 업종 (AI 가 정한 짧은 영문) */
export async function recordIndustry(user: SessionUser, industry: string): Promise<void> {
  const key = industry
    .toLowerCase()
    .replace(/[^a-z0-9 &-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
  if (!key || user.role === "manager") return;
  try {
    await dayRef().set({ industries: { [key]: FieldValue.increment(1) } }, { merge: true });
  } catch {
    // 통계용이라 무시
  }
}

/**
 * 실제 원가 한 요청 (분석 한 번 · 그림 한 칸). Claude·fal 을 한 번도 안 불렀으면 기록하지 않는다.
 * 2초 넘게 걸리면 기다리지 않는다 (응답을 붙잡지 않게).
 */
export async function recordCost(
  user: { role: string } | null,
  kind: "analyze" | "full" | "upscale" | "understand" | "talk",
  m: Meter,
  outcome: CostOutcome,
  look?: string,
): Promise<void> {
  if (!m.claude.calls && !m.fal.calls) return;
  const inc = Object.fromEntries(
    Object.entries(meterBucket(m, outcome, user?.role === "manager")).map(([k, v]) => [
      k,
      FieldValue.increment(v),
    ]),
  );
  const key = (look ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 30);
  const write = dayRef()
    .set({ cost: { [kind]: inc }, ...(key ? { costLook: { [key]: inc } } : {}) }, { merge: true })
    .catch((err) =>
      console.warn("[usage] 원가 기록 실패", kind, err instanceof Error ? err.message : ""),
    );
  await Promise.race([write, new Promise((ok) => setTimeout(ok, FUNNEL_WAIT_MS))]);
}

/** 기다리는 시간 제한 (기록이 늦어도 로그인·만들기를 붙잡지 않게). 시간이 지나면 기록은 뒤에서 마저 하거나 버린다 */
const FUNNEL_WAIT_MS = 2000;

/** 퍼널 한 단계 (관리자는 세지 않음). 로그인한 사람이면 그날 uid 도 남겨 사람 수로 센다. 2초 넘게 걸리면 기다리지 않는다 */
export async function recordFunnel(
  step: FunnelStep,
  who: { uid: string; role: string } | null,
): Promise<void> {
  if (who?.role === "manager") return;
  const write = dayRef()
    .set(
      {
        funnelHits: { [step]: FieldValue.increment(1) },
        ...(who ? { funnelUsers: { [step]: { [who.uid]: true } } } : {}),
      },
      { merge: true },
    )
    .catch(() => undefined); // 통계용이라 무시
  await Promise.race([write, new Promise((ok) => setTimeout(ok, FUNNEL_WAIT_MS))]);
}

export type DayUsage = {
  day: string;
  actions: Record<string, number>;
  staff: Record<string, number>;
  refunds: Record<string, number>;
  credits: number;
  active: number;
  industries: Record<string, number>;
  ms: Record<string, number>;
  msN: Record<string, number>;
  review: Record<string, number>;
  flaws: Record<string, number>;
  /** 퍼널 (그날 단계 횟수 · 단계를 지난 uid · 무언가를 한 uid) */
  funnel: FunnelDay;
  /** 실제 원가 (2026-11-24 부터) */
  cost: Record<string, CostBucket>;
  costLook: Record<string, CostBucket>;
  /** 조잡한 AI 디자인 신호 (recordTells) */
  tells: Record<string, number>;
  tellLook: Record<string, { n?: number; flag?: number }>;
};

/** 최근 days 일 (오늘 포함, 오래된 날부터) */
export async function loadUsage(days: number): Promise<DayUsage[]> {
  const ids = Array.from({ length: days }, (_, i) =>
    kstDate(new Date(Date.now() - (days - 1 - i) * 86_400_000)),
  );
  const snaps = await db.getAll(...ids.map((id) => db.collection(USAGE).doc(id)));
  return snaps.map((s, i) => {
    const d = (s.data() ?? {}) as Partial<{
      actions: Record<string, number>;
      staff: Record<string, number>;
      refunds: Record<string, number>;
      credits: number;
      active: Record<string, boolean>;
      industries: Record<string, number>;
      ms: Record<string, number>;
      msN: Record<string, number>;
      review: Record<string, number>;
      flaws: Record<string, number>;
      funnelHits: Record<string, number>;
      funnelUsers: Record<string, Record<string, boolean>>;
      cost: Record<string, CostBucket>;
      costLook: Record<string, CostBucket>;
      tells: Record<string, number>;
      tellLook: Record<string, { n?: number; flag?: number }>;
    }>;
    const funnel: FunnelDay = {
      hits: Object.fromEntries(ALL_STEPS.map((k) => [k, d.funnelHits?.[k] ?? 0])),
      users: Object.fromEntries(ALL_STEPS.map((k) => [k, Object.keys(d.funnelUsers?.[k] ?? {})])),
      active: Object.keys(d.active ?? {}),
    };
    return {
      day: ids[i],
      actions: d.actions ?? {},
      staff: d.staff ?? {},
      refunds: d.refunds ?? {},
      credits: d.credits ?? 0,
      active: Object.keys(d.active ?? {}).length,
      industries: d.industries ?? {},
      ms: d.ms ?? {},
      msN: d.msN ?? {},
      review: d.review ?? {},
      flaws: d.flaws ?? {},
      funnel,
      cost: d.cost ?? {},
      costLook: d.costLook ?? {},
      tells: d.tells ?? {},
      tellLook: d.tellLook ?? {},
    };
  });
}
