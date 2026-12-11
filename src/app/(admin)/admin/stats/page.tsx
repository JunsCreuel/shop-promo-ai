import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { db } from "@/lib/firebase/admin";
import { loadUsage, type DayUsage } from "@/lib/admin/usage";
import {
  ACTION_COST_WON,
  DELIVERED_WON,
  PLAN_CARDS,
  RENDER_TRIES,
  storedPlanIds,
} from "@/lib/credits/plans";
import { summarizeCost } from "@/lib/admin/costStats";
import { USD_KRW } from "@/lib/auto/costMeter";
import { LOOK_INFO } from "@/components/auto-banner/fullEngine";
import { TELLS } from "@/lib/auto/tells";
import { PageHeader } from "@/components/ui/PageHeader";
import { PublicCountForm } from "@/components/admin/PublicCountForm";
import { getGenerated } from "@/lib/stats/generated";
import { countOnboarding } from "@/lib/onboarding/store";
import {
  SOURCES,
  SOURCE_IDS,
  VOLUMES,
  VOLUME_IDS,
  WHOS,
  WHO_IDS,
} from "@/components/onboarding/questions";
import { summarizeFunnel, type FunnelRow } from "@/lib/admin/funnelSteps";
import { trialGateToday } from "@/lib/credits/credits";
import {
  TRIAL_PER_DAY,
  TRIAL_PER_IP_PER_DAY,
  emptyGate,
  summarizeGate,
} from "@/lib/credits/trialGate";

export const metadata: Metadata = { title: "통계" };
export const dynamic = "force-dynamic";

/**
 * 관리자 통계 (2026-10-26): 가입자·요금제·만든 것·기능별 사용(오늘/7일/30일, 실패율)·날마다 사용·업종·예상 AI 원가.
 * 사용 기록은 lib/admin/usage.ts (2026-10-26 부터 쌓임). 관리자 계정이 쓴 것은 손님 숫자에 넣지 않는다.
 */

const ACTION_LABEL: Record<string, string> = {
  understand: "문답 읽기",
  fill: "사진으로 내용 채우기",
  analyze: "새 디자인",
  design: "매장 배너형 설계",
  image: "AI 사진",
  imageSet: "사진 다시 만들기 (4장)",
  edit: "말로 고치기",
  upscale: "인쇄용 고화질",
  research: "시장 조사",
  cards: "카드뉴스 세트",
  rewrite: "카드뉴스 문구 다시 쓰기",
  blog: "블로그 글",
  full: "새 홍보물 (디자인 4개)",
  fullTrial: "무료 체험 홍보물 (디자인 2개)",
  fullNotice: "안내문 홍보물 (디자인 2개)",
  redraw: "다른 디자인 받기",
  coupon: "쿠폰",
  photoCut: "사진 편집 · 배경 지우기",
  photoSharp: "사진 편집 · 선명하게",
  photoStudio: "사진 편집 · 스튜디오 사진",
  blogPhotos: "블로그 사진 · 글 읽기",
  menu: "메뉴판 (2장)",
  blogPhoto: "블로그 사진 · 한 장 다시",
};
/** 한 번 쓸 때 AI 원가 (원, 대략. CLAUDE.md 요금제 결정의 계산 기준. analyze 는 배치 설계도가 붙은 뒤 약 70원, 2026-11-17 고침) */
/** 작업 1번 원가 (원, 어림) — 요금제 마진 테스트와 같은 표 (lib/credits/plans.ts ACTION_COST_WON) */
const COST_WON: Readonly<Record<string, number>> = ACTION_COST_WON;

/** 검수가 찾은 문제 종류 (lib/auto/edit.ts REVIEW_FLAWS) */
const FLAW_LABEL: [string, string][] = [
  ["overlap", "겹침·잘림"],
  ["contrast", "안 읽힘 (대비·크기)"],
  ["hierarchy", "순서가 안 보임"],
  ["spacing", "치우침·여백"],
  ["letters", "입체 글자가 틀림"],
  ["other", "그 밖"],
];

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const num = (n: number) => n.toLocaleString("ko-KR");
const sumOf = (days: DayUsage[], key: "actions" | "refunds" | "staff", action: string) =>
  days.reduce((n, d) => n + (d[key][action] ?? 0), 0);
const total = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
/** 최근 30일 한 번에 걸린 평균 시간 (초). 잰 기록이 없으면 — */
const avgSec = (days: DayUsage[], action: string) => {
  const n = days.reduce((s, d) => s + (d.msN[action] ?? 0), 0);
  return n ? `${(days.reduce((s, d) => s + (d.ms[action] ?? 0), 0) / n / 1000).toFixed(1)}초` : "—";
};

async function count(q: FirebaseFirestore.Query): Promise<number> {
  try {
    return (await q.count().get()).data().count;
  } catch {
    return 0;
  }
}

/** 가입자·요금제·만든 것 개수와 30일 사용 기록 */
async function loadStats() {
  const now = Date.now();
  const iso = (days: number) => new Date(now - days * 86_400_000).toISOString();
  const users = db.collection("users");
  const credits = db.collection("credits");
  const designs = db.collection("designs");
  const [
    usage,
    usersAll,
    users7,
    users30,
    planCounts,
    designAll,
    designCards,
    designBlog,
    designEditor,
    sources,
    volumes,
    whos,
    gate,
  ] = await Promise.all([
    loadUsage(30),
    count(users),
    count(users.where("createdAt", ">=", iso(7))),
    count(users.where("createdAt", ">=", iso(30))),
    // 예전 등급 이름(라이트·스탠다드)은 스타터·프로로 같이 센다 (2026-11-18)
    Promise.all(PLAN_CARDS.map((p) => count(credits.where("plan", "in", storedPlanIds(p.id))))),
    count(designs),
    count(designs.where("mode", "==", "cards")),
    count(designs.where("mode", "==", "blog")),
    count(designs.where("mode", "==", "editor")),
    countOnboarding("source", SOURCE_IDS),
    countOnboarding("volume", VOLUME_IDS),
    countOnboarding("who", WHO_IDS),
    trialGateToday().catch(() => emptyGate()),
  ]);
  return {
    usage,
    usersAll,
    users7,
    users30,
    planCounts,
    designAll,
    designCards,
    designBlog,
    designEditor,
    sources,
    volumes,
    whos,
    gate: summarizeGate(gate),
  };
}

export default async function StatsPage() {
  await requireManager();
  const [
    {
      usage,
      usersAll,
      users7,
      users30,
      planCounts,
      designAll,
      designCards,
      designBlog,
      designEditor,
      sources,
      volumes,
      whos,
      gate,
    },
    generated,
  ] = await Promise.all([loadStats(), getGenerated(true)]);

  const today = usage.slice(-1);
  const sumKey = (key: "review" | "flaws", k: string) =>
    usage.reduce((n, d) => n + (d[key][k] ?? 0), 0);
  const review = {
    ready: sumKey("review", "ready"),
    fix: sumKey("review", "fix"),
    unknown: sumKey("review", "unknown"),
  };
  const flaws = Object.fromEntries(FLAW_LABEL.map(([id]) => [id, sumKey("flaws", id)]));
  // 조잡한 AI 디자인 신호 (자동 검사 1단계, 2026-12-08~)
  const tellSum = (k: string) => usage.reduce((n, d) => n + (d.tells[k] ?? 0), 0);
  const tellN = tellSum("n");
  const tellFlag = tellSum("flag");
  const tellPct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");
  const tellLooks = Object.entries(
    usage.reduce<Record<string, { n: number; flag: number }>>((acc, d) => {
      for (const [k, v] of Object.entries(d.tellLook))
        acc[k] = { n: (acc[k]?.n ?? 0) + (v.n ?? 0), flag: (acc[k]?.flag ?? 0) + (v.flag ?? 0) };
      return acc;
    }, {}),
  )
    .sort(
      (a, b) =>
        b[1].flag / Math.max(1, b[1].n) - a[1].flag / Math.max(1, a[1].n) || b[1].n - a[1].n,
    )
    .slice(0, 12);
  const week = usage.slice(-7);
  const actions = Object.keys(ACTION_LABEL);
  const daily = usage.map((d) => ({
    day: d.day.slice(5).replace("-", "."),
    n: total(d.actions),
    active: d.active,
  }));
  const maxDaily = Math.max(1, ...daily.map((d) => d.n));
  const industries = Object.entries(
    usage.reduce<Record<string, number>>((acc, d) => {
      for (const [k, v] of Object.entries(d.industries)) acc[k] = (acc[k] ?? 0) + v;
      return acc;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const maxInd = Math.max(1, ...industries.map(([, n]) => n));
  const credits30 = usage.reduce((n, d) => n + d.credits, 0);
  const cost30 = actions.reduce(
    (n, a) => n + (sumOf(usage, "actions", a) - sumOf(usage, "refunds", a)) * (COST_WON[a] ?? 0),
    0,
  );
  const active7 = week.reduce((n, d) => n + d.active, 0);
  const funnel7 = summarizeFunnel(week.map((d) => d.funnel));
  const funnel30 = summarizeFunnel(usage.map((d) => d.funnel));
  const unit = (r: FunnelRow) => (r.unit === "hits" ? "회" : "명");
  const rate = (r: FunnelRow) => (r.rate === null ? "—" : `${r.rate}%`);

  // 실제 원가 (원가 계량기, 2026-11-24 부터): 요금 계산 가정(plans.ts)과 나란히
  const real30 = summarizeCost(usage, USD_KRW);
  const real7 = summarizeCost(week, USD_KRW);
  const pct = (r: number | null) => (r === null ? "—" : `${Math.round(r * 100)}%`);
  const wonOr = (n: number | null) => (n === null ? "—" : won(n));
  const lookName = (id: string) =>
    (LOOK_INFO as Record<string, { name: string } | undefined>)[id]?.name ?? id;
  const realRows: [string, string, string, string][] = [
    [
      "주문 분석 1번",
      wonOr(real7.analyze.avgWon),
      wonOr(real30.analyze.avgWon),
      won(ACTION_COST_WON.analyze),
    ],
    [
      "한 칸에 그린 장수 (다시 그리기 포함)",
      real7.full.rendersPerCell === null ? "—" : `${real7.full.rendersPerCell.toFixed(2)}장`,
      real30.full.rendersPerCell === null ? "—" : `${real30.full.rendersPerCell.toFixed(2)}장`,
      `${RENDER_TRIES}장`,
    ],
    ["글자 검사 통과율", pct(real7.full.passRate), pct(real30.full.passRate), "—"],
    [
      "손님에게 간 그림 한 장",
      wonOr(real7.full.wonPerDelivered),
      wonOr(real30.full.wonPerDelivered),
      won(DELIVERED_WON),
    ],
    [
      "포스터·인스타 한 건 (분석 + 4장)",
      wonOr(real7.orderOf4Won),
      wonOr(real30.orderOf4Won),
      won(ACTION_COST_WON.full),
    ],
    // 인쇄용 고화질 (P-008, 요금제팀 13-2: 처음 포함 3번 무료의 마진을 실측으로)
    [
      "인쇄용 고화질 한 번 (키우기)",
      wonOr(real7.upscale.wonPerUse),
      wonOr(real30.upscale.wonPerUse),
      "—",
    ],
    // 문답 읽기 (P-023 2단계, 자유 글을 칸에 나눠 넣기 · haiku): 1원 아래라 소수 한 자리
    [
      "문답 읽기 한 번",
      real7.understand.wonPerUse === null ? "—" : `${real7.understand.wonPerUse}원`,
      real30.understand.wonPerUse === null ? "—" : `${real30.understand.wonPerUse}원`,
      "약 0.6원",
    ],
    ["인쇄용 고화질 받은 횟수", `${num(real7.upscale.n)}번`, `${num(real30.upscale.n)}번`, "—"],
    ["실제 원가 합", won(real7.totalWon), won(real30.totalWon), "—"],
  ];

  const tiles = [
    {
      label: "전체 가입자",
      value: num(usersAll),
      sub: `7일 +${num(users7)} · 30일 +${num(users30)}`,
    },
    {
      label: "오늘 사용",
      value: num(total(today[0]?.actions ?? {})),
      sub: `손님 ${num(today[0]?.active ?? 0)}명`,
    },
    { label: "30일 쓴 크레딧", value: num(credits30), sub: "관리자 제외" },
    { label: "30일 예상 AI 원가", value: won(cost30), sub: `7일 이용 손님 ${num(active7)}명·일` },
  ];

  return (
    <div className="space-y-10">
      <PageHeader title="통계" />
      {generated && <PublicCountForm {...generated} />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-card border border-line bg-white p-4">
            <p className="text-sm text-muted">{t.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{t.value}</p>
            <p className="mt-1 text-xs text-muted tabular-nums">{t.sub}</p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="text-lg font-bold">가입부터 다운로드까지</h2>
        <p className="mt-1 text-sm text-muted">
          2026-11-17 부터 쌓임 · 관리자 계정 제외 · 로그인 전 단계는 횟수, 로그인 뒤 단계는 사람 수
          (기간 안 중복 없이)
        </p>
        <div className="mt-3 overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-subtle text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">단계</th>
                <th className="px-4 py-2.5 text-right font-medium">7일</th>
                <th className="px-4 py-2.5 text-right font-medium">앞 단계 대비</th>
                <th className="px-4 py-2.5 text-right font-medium">30일</th>
                <th className="px-4 py-2.5 text-right font-medium">앞 단계 대비</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              {funnel30.rows.map((r30, i) => {
                const r7 = funnel7.rows[i];
                return (
                  <tr key={r30.id}>
                    <td className="px-4 py-2.5">{r30.label}</td>
                    <td className="px-4 py-2.5 text-right">{`${num(r7.value)}${unit(r7)}`}</td>
                    <td className="px-4 py-2.5 text-right text-muted">{rate(r7)}</td>
                    <td className="px-4 py-2.5 text-right">{`${num(r30.value)}${unit(r30)}`}</td>
                    <td className="px-4 py-2.5 text-right text-muted">{rate(r30)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-body tabular-nums">
          {funnel30.side
            .map(
              (r, i) => `${r.label} 7일 ${num(funnel7.side[i].value)}회 · 30일 ${num(r.value)}회`,
            )
            .join(" / ")}
          {` / 다시 온 사람(이틀 이상) 7일 ${num(funnel7.returning)}명 · 30일 ${num(funnel30.returning)}명 (30일 이용 ${num(funnel30.activeUsers)}명 중)`}
        </p>
        {/* 무료 체험 반복 막기 (2026-11-19 보안 점검 ①+②): 같은 연결 하루 3계정 · 하루 전체 100건 */}
        <p className="mt-1 text-sm text-body tabular-nums">
          {`오늘 무료 체험 ${num(gate.granted)} / ${num(TRIAL_PER_DAY)}건 · 못 받음 ${num(gate.deniedIp + gate.deniedDaily)}회 (같은 연결 ${TRIAL_PER_IP_PER_DAY}계정 넘음 ${num(gate.deniedIp)} · 하루 상한 ${num(gate.deniedDaily)}) · 같은 연결에서 2번 이상 가입 ${num(gate.multiIps)}곳 (가장 많은 곳 ${num(gate.maxPerIp)}번)`}
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">기능별 사용</h2>
        <div className="mt-3 overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-subtle text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">기능</th>
                <th className="px-4 py-2.5 text-right font-medium">오늘</th>
                <th className="px-4 py-2.5 text-right font-medium">7일</th>
                <th className="px-4 py-2.5 text-right font-medium">30일</th>
                <th className="px-4 py-2.5 text-right font-medium">실패율</th>
                <th className="px-4 py-2.5 text-right font-medium">평균 시간</th>
                <th className="px-4 py-2.5 text-right font-medium">관리자 30일</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft tabular-nums">
              {actions.map((a) => {
                const n30 = sumOf(usage, "actions", a);
                const fail = sumOf(usage, "refunds", a);
                return (
                  <tr key={a}>
                    <th className="px-4 py-2.5 font-medium text-body">{ACTION_LABEL[a]}</th>
                    <td className="px-4 py-2.5 text-right">{num(sumOf(today, "actions", a))}</td>
                    <td className="px-4 py-2.5 text-right">{num(sumOf(week, "actions", a))}</td>
                    <td className="px-4 py-2.5 text-right font-bold">{num(n30)}</td>
                    <td
                      className={`px-4 py-2.5 text-right ${n30 && fail / n30 > 0.1 ? "font-bold text-danger" : "text-muted"}`}
                    >
                      {n30 ? `${Math.round((fail / n30) * 100)}%` : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right text-muted">{avgSec(usage, a)}</td>
                    <td className="px-4 py-2.5 text-right text-muted">
                      {num(sumOf(usage, "staff", a))}
                    </td>
                  </tr>
                );
              })}
              <tr>
                <th className="px-4 py-2.5 font-medium text-body">누끼 (사진에 포함)</th>
                <td colSpan={4} />
                <td className="px-4 py-2.5 text-right text-muted">{avgSec(usage, "cutout")}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold">실제 원가</h2>
        <p className="mt-1 text-sm text-muted tabular-nums">
          {`2026-11-24 부터 쌓임 · Claude 실제 토큰 + fal 실제 장수 · 관리자 시험 포함 (30일 ${num(real30.staffN)}번) · 환율 ${num(USD_KRW)}원 · 30일 Claude ${won(real30.claudeWon)} · fal ${won(real30.falWon)}`}
        </p>
        <div className="mt-3 overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-subtle text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">항목</th>
                <th className="px-4 py-2.5 text-right font-medium">7일</th>
                <th className="px-4 py-2.5 text-right font-medium">30일</th>
                <th className="px-4 py-2.5 text-right font-medium">요금 계산 가정</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft tabular-nums">
              {realRows.map(([label, v7, v30, guess]) => (
                <tr key={label}>
                  <th className="px-4 py-2.5 font-medium text-body">{label}</th>
                  <td className="px-4 py-2.5 text-right">{v7}</td>
                  <td className="px-4 py-2.5 text-right font-bold">{v30}</td>
                  <td className="px-4 py-2.5 text-right text-muted">{guess}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {real30.looks.length ? (
          <div className="mt-3 overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-subtle text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">디자인 (30일)</th>
                  <th className="px-4 py-2.5 text-right font-medium">칸</th>
                  <th className="px-4 py-2.5 text-right font-medium">통과율</th>
                  <th className="px-4 py-2.5 text-right font-medium">칸당 그린 장수</th>
                  <th className="px-4 py-2.5 text-right font-medium">그림 한 장 원가</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft tabular-nums">
                {real30.looks.map((l) => (
                  <tr key={l.look}>
                    <th className="px-4 py-2.5 font-medium text-body">{lookName(l.look)}</th>
                    <td className="px-4 py-2.5 text-right">{num(l.n)}</td>
                    <td
                      className={`px-4 py-2.5 text-right ${l.passRate !== null && l.passRate < 0.8 ? "font-bold text-danger" : ""}`}
                    >
                      {pct(l.passRate)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right ${l.rendersPerCell !== null && l.rendersPerCell > RENDER_TRIES ? "font-bold text-danger" : ""}`}
                    >
                      {l.rendersPerCell === null ? "—" : `${l.rendersPerCell.toFixed(2)}장`}
                    </td>
                    <td className="px-4 py-2.5 text-right">{wonOr(l.wonPerDelivered)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section>
        <h2 className="text-lg font-bold">날마다 사용 (30일)</h2>
        <div className="mt-3 rounded-card border border-line p-4">
          <div
            className="flex h-40 items-end gap-1"
            role="img"
            aria-label="최근 30일 날마다 사용 횟수"
          >
            {daily.map((d) => (
              <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
                <div
                  className="rounded-t bg-brand-500"
                  style={{ height: `${(d.n / maxDaily) * 100}%`, minHeight: d.n ? 2 : 0 }}
                />
                <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-xs text-white group-hover:block">
                  {d.day} · {d.n}번 · {d.active}명
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted tabular-nums">
            <span>{daily[0]?.day}</span>
            <span>최대 {num(maxDaily)}번</span>
            <span>{daily[daily.length - 1]?.day}</span>
          </div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-3">
        <section>
          <h2 className="text-lg font-bold">요금제별 손님</h2>
          <ul className="mt-3 divide-y divide-line-soft rounded-card border border-line text-sm">
            {PLAN_CARDS.map((p, i) => (
              <li key={p.id} className="flex justify-between px-4 py-2.5">
                <span className="text-body">{p.name}</span>
                <span className="font-bold tabular-nums">{num(planCounts[i])}명</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-lg font-bold">만든 것 (전체)</h2>
          <ul className="mt-3 divide-y divide-line-soft rounded-card border border-line text-sm">
            {[
              ["배너·포스터·현수막", designAll - designCards - designBlog - designEditor],
              ["카드뉴스 세트", designCards],
              ["블로그 글", designBlog],
              ["직접 만들기", designEditor],
            ].map(([label, n]) => (
              <li key={label} className="flex justify-between px-4 py-2.5">
                <span className="text-body">{label}</span>
                <span className="font-bold tabular-nums">{num(Number(n))}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="text-lg font-bold">업종 (30일, 새 디자인 기준)</h2>
          {industries.length ? (
            <ul className="mt-3 space-y-2 text-sm">
              {industries.map(([k, n]) => (
                <li key={k}>
                  <div className="flex justify-between">
                    <span className="truncate text-body">{k}</span>
                    <span className="tabular-nums text-muted">{num(n)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-subtle">
                    <div
                      className="h-1.5 rounded-full bg-brand-500"
                      style={{ width: `${(n / maxInd) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">아직 기록이 없어요.</p>
          )}
        </section>
      </div>

      {/* 조잡한 AI 디자인 신호: 손님에게 간 시안을 글자 검사와 같은 호출에서 검사 (자동 검사 1단계 — 기록만, 2단계 "단정하게 고쳐 그리기"를 켤지 정하는 자료) */}
      <section>
        <h2 className="text-lg font-bold">조잡한 AI 디자인 신호 (30일)</h2>
        <div className="mt-3 grid gap-8 lg:grid-cols-2">
          <ul className="divide-y divide-line-soft rounded-card border border-line text-sm">
            <li className="flex justify-between px-4 py-2.5">
              <span className="text-body">검사한 시안</span>
              <span className="font-bold tabular-nums">{num(tellN)}장</span>
            </li>
            <li className="flex justify-between px-4 py-2.5">
              <span className="text-body">두 개 넘게 걸린 시안</span>
              <span className="font-bold tabular-nums">
                {num(tellFlag)}장 · {tellPct(tellFlag, tellN)}
              </span>
            </li>
            {TELLS.map(([id, label]) => (
              <li key={id} className="flex justify-between px-4 py-2.5">
                <span className="text-body">{label}</span>
                <span className="tabular-nums">
                  {num(tellSum(id))}장 · {tellPct(tellSum(id), tellN)}
                </span>
              </li>
            ))}
          </ul>
          <ul className="divide-y divide-line-soft rounded-card border border-line text-sm">
            {tellLooks.length ? (
              tellLooks.map(([look, v]) => (
                <li key={look} className="flex justify-between px-4 py-2.5">
                  <span className="truncate text-body">{lookName(look)}</span>
                  <span className="tabular-nums">
                    {num(v.flag)}/{num(v.n)}장 · {tellPct(v.flag, v.n)}
                  </span>
                </li>
              ))
            ) : (
              <li className="px-4 py-2.5 text-muted">아직 기록이 없어요.</li>
            )}
          </ul>
        </div>
      </section>

      {/* 디자인 검수 판정: 받은 그림 그대로 상용 가능했는지, 무엇이 자주 틀리는지 (자동화 루프의 통과 기준을 정하는 자료) */}
      <section>
        <h2 className="text-lg font-bold">디자인 검수 판정 (30일)</h2>
        <div className="mt-3 grid gap-8 lg:grid-cols-2">
          <ul className="divide-y divide-line-soft rounded-card border border-line text-sm">
            {(
              [
                ["그대로 써도 됨", review.ready],
                ["손볼 곳 있음", review.fix],
                ["판정 없음", review.unknown],
              ] as [string, number][]
            ).map(([label, n]) => (
              <li key={label} className="flex justify-between px-4 py-2.5">
                <span className="text-body">{label}</span>
                <span className="font-bold tabular-nums">{num(n)}번</span>
              </li>
            ))}
            <li className="flex justify-between px-4 py-2.5">
              <span className="text-body">그대로 써도 되는 비율</span>
              <span className="font-bold tabular-nums">
                {review.ready + review.fix
                  ? `${Math.round((review.ready / (review.ready + review.fix)) * 100)}%`
                  : "—"}
              </span>
            </li>
          </ul>
          <ul className="divide-y divide-line-soft rounded-card border border-line text-sm">
            {FLAW_LABEL.map(([id, label]) => (
              <li key={id} className="flex justify-between px-4 py-2.5">
                <span className="text-body">{label}</span>
                <span className="font-bold tabular-nums">{num(flaws[id] ?? 0)}번</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 가입 후 질문 답 (건너뛴 사람은 빠짐) */}
      <div className="grid gap-8 lg:grid-cols-3">
        {[
          {
            title: "알게 된 곳 (가입 설문)",
            items: SOURCES as readonly { id: string; label: string }[],
            counts: sources,
          },
          {
            title: "한 달에 필요한 양 (가입 설문)",
            items: VOLUMES as readonly { id: string; label: string }[],
            counts: volumes,
          },
          {
            title: "어떤 분 (가입 설문, 2026-11-18 부터)",
            items: WHOS as readonly { id: string; label: string }[],
            counts: whos,
          },
        ].map((g) => (
          <section key={g.title}>
            <h2 className="text-lg font-bold">{g.title}</h2>
            <ul className="mt-3 divide-y divide-line-soft rounded-card border border-line text-sm">
              {g.items.map((it) => (
                <li key={it.id} className="flex justify-between px-4 py-2.5">
                  <span className="text-body">{it.label}</span>
                  <span className="font-bold tabular-nums">{num(g.counts[it.id] ?? 0)}명</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
