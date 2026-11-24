import Link from "next/link";
import type { ReactNode } from "react";
import { FIRST_PRICE, PRICE_ITEMS, SUB_EXTRAS, SUB_PLANS, SUB_TERMS, fmtWon, planCard, subMonthly } from "@/lib/credits/plans";

/**
 * 요금제 화면·첫 화면이 같이 쓰는 가격표 (2026-11-24 사용자 결정 "최종안 요금제표로 가자", 숫자는 lib/credits/plans.ts PRICE_ITEMS · SUB_PLANS 한 곳).
 * 사장님 홍보물 = 한 개씩 사는 기본 · 고급 · 이벤트 세트, 매주 올리는 것 = 월 구독 라이트 · 스탠다드 (2026-11-24 요금제·확장 전략,
 * docs/agents/strategy-2026-11-24-pricing-expansion.md). 가격 메시지: 건당 = 외주 대신, 구독 = 툴보다 싸고 직접 디자인할 필요 없음. 크레딧 표는 손님 화면에서 뺐다.
 * 결제는 아직 없어서 버튼은 "결제 준비 중" (누를 수 없는 회색). 추천 표시는 고급 (가게는 결국 인쇄하니까 가장 많이 고를 가운데 칸).
 */

const DISABLED_BTN = "inline-flex items-center justify-center rounded-btn border border-line bg-subtle font-medium text-muted";
const PICK = "plus";

function Lines({ lines }: { lines: readonly string[] }) {
  return (
    <ul className="mt-5 flex-1 space-y-2.5 border-t border-line-soft pt-5 text-sm text-body">
      {lines.map((l) => (
        <li key={l} className="flex items-start gap-2">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden />
          {l}
        </li>
      ))}
    </ul>
  );
}

function Price({ price, unit }: { price: number; unit: string }) {
  return (
    <p className="mt-4">
      <span className="text-2xl font-bold tabular-nums">{fmtWon(price)}</span>
      <span className="text-sm font-medium">원</span>
      <span className="ml-1 text-sm text-muted">/ {unit}</span>
    </p>
  );
}

/** heading = 왼쪽 제목 묶음 (요금제 화면 h1 · 첫 화면 h2) */
export function PlanTable({ heading }: { heading?: ReactNode }) {
  const free = planCard("free");
  return (
    <div className="space-y-16">
      <div>
        {heading && <div className="mb-10">{heading}</div>}
        <h3 className="text-lg font-bold">홍보물 단일 결제 요금제</h3>
        <p className="mt-1 text-sm text-muted">외주의 3분의 1 가격, 기다리지 않고 바로</p>
        <div className="mt-4 grid gap-4 md:grid-cols-4">
          <div className="flex flex-col rounded-card border border-line p-6">
            <p className="text-lg font-bold">{free.name}</p>
            <p className="mt-1 text-sm text-muted">처음 써 보는 분</p>
            <p className="mt-4 text-2xl font-bold">무료</p>
            <Lines lines={["홍보물 1개 (디자인 2개 중 고르기)", "가입 때 한 번", "워터마크 미리보기"]} />
            <Link href="/login" className="press mt-6 inline-flex h-12 items-center justify-center rounded-btn border border-line bg-white text-base font-medium text-ink hover:bg-subtle">
              시작하기
            </Link>
          </div>
          {PRICE_ITEMS.map((p) => {
            const pick = p.id === PICK;
            return (
              <div key={p.id} className={`flex flex-col rounded-card p-6 ${pick ? "border-2 border-brand-500" : "border border-line"}`}>
                <div className="flex items-center gap-2">
                  <p className="text-lg font-bold">{p.name}</p>
                  {pick && <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-medium text-brand-700">추천</span>}
                </div>
                <Price price={p.price} unit="한 개" />
                {p.id === "basic" && <p className="mt-1 text-sm font-medium text-brand-700 tabular-nums">처음 1개는 {fmtWon(FIRST_PRICE)}원</p>}
                <Lines lines={p.lines} />
                <button type="button" disabled className={`mt-6 h-12 text-base ${DISABLED_BTN}`}>
                  결제 준비 중
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        {/* 2026-11-24 요금제·확장 전략: "개인 전용 요금제(블로그 월 요금)" → 인스타 피드 중심 월 구독 두 단계 */}
        <h3 className="text-lg font-bold">월 구독 요금제</h3>
        <p className="mt-1 text-sm text-muted">디자인 툴보다 싸고, 직접 디자인할 필요 없이</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {SUB_PLANS.map((p) => (
            <div key={p.id} className="flex flex-col rounded-card border border-line p-6">
              <p className="text-lg font-bold">{p.name}</p>
              <p className="mt-1 text-sm text-muted">{p.who}</p>
              <Price price={p.price} unit="월" />
              <p className="mt-1 text-sm font-medium text-brand-700 tabular-nums">
                {SUB_TERMS.map((t) => `${t.months === 12 ? "연간" : `${t.months}개월`} 결제 월 ${fmtWon(subMonthly(p.price, t.discount))}원`).join(" · ")}
              </p>
              <Lines lines={p.lines} />
              <button type="button" disabled className={`mt-6 h-12 text-base ${DISABLED_BTN}`}>
                결제 준비 중
              </button>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted tabular-nums">구독 중 더 쓰기: {SUB_EXTRAS.map((x) => `${x.label} ${fmtWon(x.price)}원`).join(" · ")}</p>
        <p className="mt-3 text-xs text-muted">부가세가 포함된 가격입니다.</p>
      </div>
    </div>
  );
}
