/**
 * 실제 원가 통계 (2026-11-24 사용자 "관리자 통계에 저장해 줘"). 원가 계량기(lib/auto/costMeter.ts)가 요청마다 센 값을
 * 하루 문서 usage/{날짜} 의 cost.{analyze|full} · costLook.{디자인} 에 더한다 (lib/admin/usage.ts recordCost).
 * 관리자 요청도 같이 센다 — 시험이어도 돈은 똑같이 나가고, 다시 그리기 비율은 누가 눌렀든 같은 표본이라서 (staff 칸에 따로 셈).
 * 이 파일은 저장소를 모르는 순수 계산 (테스트용).
 */
export const COST_FIELDS = [
  "n",
  "staff",
  "ok",
  "fail",
  "err",
  "falImages",
  "claudeCalls",
  "claudeIn",
  "claudeOut",
  "claudeUsd",
  "falUsd",
] as const;
export type CostField = (typeof COST_FIELDS)[number];
export type CostBucket = Partial<Record<CostField, number>>;
export type CostDay = { cost: Record<string, CostBucket>; costLook: Record<string, CostBucket> };
/** ok = 손님에게 감 · fail = 글자 검사에서 두 번 다 떨어짐(환불) · err = 중간에 오류 */
export type CostOutcome = "ok" | "fail" | "err";

type MeterLike = {
  claude: { calls: number; input: number; output: number; usd: number };
  fal: { images: number; usd: number };
};

/** 요청 하나 → 더할 칸 (0 인 칸은 뺌) */
export function meterBucket(m: MeterLike, outcome: CostOutcome, staff: boolean): CostBucket {
  const all: CostBucket = {
    n: 1,
    staff: staff ? 1 : 0,
    [outcome]: 1,
    falImages: m.fal.images,
    claudeCalls: m.claude.calls,
    claudeIn: m.claude.input,
    claudeOut: m.claude.output,
    claudeUsd: m.claude.usd,
    falUsd: m.fal.usd,
  };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v)) as CostBucket;
}

function add(buckets: (CostBucket | undefined)[]): Record<CostField, number> {
  const out = Object.fromEntries(COST_FIELDS.map((f) => [f, 0])) as Record<CostField, number>;
  for (const b of buckets) for (const f of COST_FIELDS) out[f] += b?.[f] ?? 0;
  return out;
}

const ratio = (a: number, b: number) => (b ? a / b : null);

/** 기간 합계: 분석 한 번 · 한 칸(그림 그리기) · 손님에게 간 그림 한 장 · 4장 건 · 디자인별 */
export function summarizeCost(days: CostDay[], usdKrw: number) {
  const wonOf = (b: Record<CostField, number>) => (b.claudeUsd + b.falUsd) * usdKrw;
  const a = add(days.map((d) => d.cost.analyze));
  const f = add(days.map((d) => d.cost.full));
  // 인쇄용 고화질 (P-008 2026-11-25, 요금제팀 13-2: 인쇄용 마진을 실측으로)
  const up = add(days.map((d) => d.cost.upscale));
  // 문답 칸 채우기 (P-023 2단계, haiku) — 자유 글이 들어올 때만
  const un = add(days.map((d) => d.cost.understand));
  const analyzeWon = wonOf(a);
  const fullWon = wonOf(f);
  const upscaleWon = wonOf(up);
  const understandWon = wonOf(un);
  const avgAnalyze = ratio(analyzeWon, a.n);
  const perDelivered = ratio(fullWon, f.ok);
  const lookKeys = [...new Set(days.flatMap((d) => Object.keys(d.costLook)))];
  const looks = lookKeys
    .map((look) => {
      const b = add(days.map((d) => d.costLook[look]));
      const per = ratio(wonOf(b), b.ok);
      return {
        look,
        n: b.n,
        ok: b.ok,
        passRate: ratio(b.ok, b.n),
        rendersPerCell: ratio(b.falImages, b.n),
        wonPerDelivered: per === null ? null : Math.round(per),
      };
    })
    .sort((x, y) => y.n - x.n);
  return {
    totalWon: Math.round(analyzeWon + fullWon + upscaleWon + understandWon),
    claudeWon: Math.round((a.claudeUsd + f.claudeUsd + up.claudeUsd + un.claudeUsd) * usdKrw),
    falWon: Math.round((a.falUsd + f.falUsd + up.falUsd) * usdKrw),
    upscale: {
      n: up.n,
      ok: up.ok,
      err: up.err,
      wonPerUse: up.n ? Math.round(upscaleWon / up.n) : null,
    },
    /** 문답 읽기 한 번 원가 (원, 소수 한 자리 — 1원 아래라서) */
    understand: {
      n: un.n,
      err: un.err,
      wonPerUse: un.n ? Math.round((understandWon / un.n) * 10) / 10 : null,
    },
    staffN: a.staff + f.staff,
    analyze: {
      n: a.n,
      avgWon: avgAnalyze === null ? null : Math.round(avgAnalyze),
      avgIn: ratio(a.claudeIn, a.claudeCalls),
      avgOut: ratio(a.claudeOut, a.claudeCalls),
    },
    full: {
      n: f.n,
      ok: f.ok,
      fail: f.fail,
      err: f.err,
      falImages: f.falImages,
      rendersPerCell: ratio(f.falImages, f.n),
      passRate: ratio(f.ok, f.n),
      wonPerCell: f.n ? Math.round(fullWon / f.n) : null,
      wonPerDelivered: perDelivered === null ? null : Math.round(perDelivered),
    },
    /** 분석 1번 + 손님에게 간 그림 4장 (포스터·인스타 한 건) */
    orderOf4Won:
      avgAnalyze === null || perDelivered === null
        ? null
        : Math.round(avgAnalyze + 4 * perDelivered),
    looks,
  };
}
