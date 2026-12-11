import Link from "next/link";
import type { ReactNode } from "react";
import {
  FIRST_PRICE,
  SHOWN_PRICE_ITEMS,
  SUBS_SHOWN,
  SUB_PLANS,
  SUB_TERMS,
  fmtWon,
  planCard,
  subMonthly,
} from "@/lib/credits/plans";

/**
 * 요금제 화면·첫 화면이 같이 쓰는 가격표 (2026-11-24 사용자 결정 "최종안 요금제표로 가자", 숫자는 lib/credits/plans.ts PRICE_ITEMS · SUB_PLANS 한 곳).
 * 사장님 홍보물 = 한 개씩 사는 기본 · 고급 · 이벤트 세트, 매주 올리는 것 = 월 구독 라이트 · 스탠다드 (2026-11-24 요금제·확장 전략,
 * docs/agents/strategy-2026-11-24-pricing-expansion.md). 월 구독이 위, 단일 결제가 아래 (2026-11-24 사용자). 크레딧 표는 손님 화면에서 뺐다.
 * 2026-11-25 사용자 "이벤트 세트랑 구독 숨기고": 보여 줄 상품은 plans.ts SHOWN_PRICE_ITEMS · SUBS_SHOWN (지금은 화면용·인쇄용만).
 * 결제는 아직 없어서 유료 카드에는 "결제 준비 중" 작은 회색 글자, 버튼은 카드 묶음 아래 "무료로 만들어 보기" 하나 (버튼 말은 사이트 전체 하나, 2026-11-26 대표) (P-012). 추천 표시는 고급 (가게는 결국 인쇄하니까 가장 많이 고를 가운데 칸) — 1px ink 테두리 + "추천" 글자, 목록 점도 ink (P-012: 주황은 누를 곳·고른 표시만).
 */

const PICK = "plus";
const CARD_W = "w-[85%] shrink-0 snap-start md:w-auto";

function Lines({ lines }: { lines: readonly string[] }) {
  return (
    <ul className="mt-5 flex-1 space-y-2.5 border-t border-line-soft pt-5 text-sm text-body">
      {lines.map((l) => (
        <li key={l} className="flex items-start gap-2">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
          {l}
        </li>
      ))}
    </ul>
  );
}

/** 유료 카드 맨 아래: 누를 것처럼 보이지 않게 작은 회색 글자만 (예전 = 회색 "결제 준비 중" 버튼이 카드에서 가장 큰 덩어리였음) */
function Pending() {
  return <p className="mt-6 text-sm text-muted">결제 준비 중</p>;
}

function Price({ price, unit }: { price: number; unit: string }) {
  return (
    <p className="mt-4">
      <span className="text-2xl font-bold tabular-nums">{fmtWon(price)}</span>
      <span className="text-sm font-semibold">원</span>
      <span className="ml-1 text-sm text-muted">/ {unit}</span>
    </p>
  );
}

/** heading = 왼쪽 제목 묶음 (요금제 화면 h1 · 첫 화면 h2) */
export function PlanTable({ heading }: { heading?: ReactNode }) {
  const free = planCard("free");
  return (
    <div className="space-y-16">
      {/* 제목과 첫 구역 사이는 예전처럼 mb-10 (Tailwind v4 space-y 는 아래 여백으로 줘서, 자식의 mb-10 이 그 값을 대신함 — 음수 여백은 겹침) */}
      {heading && <div className="mb-10">{heading}</div>}
      {SUBS_SHOWN && (
        <div>
          {/* 2026-11-24 사용자: 월 구독을 위로, 단일 결제는 아래로. 구역 밑 설명 줄·"구독 중 더 쓰기" 줄은 뺌 ("AI 같은 어투, 스스로 추가하지 마") */}
          <h3 className="text-lg font-bold">월 구독</h3>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {SUB_PLANS.map((p) => (
              <div key={p.id} className="flex flex-col rounded-card border border-line p-6">
                <p className="text-lg font-bold">{p.name}</p>
                <p className="mt-1 text-sm text-muted">{p.who}</p>
                <Price price={p.price} unit="월" />
                <p className="mt-1 text-sm font-semibold text-ink tabular-nums">
                  {SUB_TERMS.map(
                    (t) =>
                      `${t.months === 12 ? "연간" : `${t.months}개월`} 결제 월 ${fmtWon(subMonthly(p.price, t.discount))}원`,
                  ).join(" · ")}
                </p>
                <Lines lines={p.lines} />
                <Pending />
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        {/* 구독 구역이 숨어 있으면 구역 이름이 제목 "요금제"와 겹쳐 뺌 (2026-11-26 대표: 가격 구역 제목은 "요금제" 그대로, 겹치는 소제목만 뺌) */}
        {SUBS_SHOWN && <h3 className="mb-4 text-lg font-bold">건별 결제</h3>}
        {/* 휴대폰은 카드 한 장 85% 씩 옆으로 넘김 (2026-11-26 P-012 묶음 4, 아임웹 요금 화면 원리: 세 장을 쌓으면 휴대폰 홈이 1,350px 길어졌음). 넓으면 칸 */}
        <div
          className={`-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden ${SHOWN_PRICE_ITEMS.length === 2 ? "md:grid-cols-3" : "md:grid-cols-4"}`}
        >
          <div className={`${CARD_W} flex flex-col rounded-card border border-line p-6`}>
            <p className="text-lg font-bold">{free.name}</p>
            <p className="mt-1 text-sm text-muted">신규 가입 고객</p>
            <p className="mt-4 text-2xl font-bold">무료</p>
            <Lines lines={["홍보물 1건 · 시안 2종", "가입 시 1회 제공", "워터마크 포함 파일"]} />
          </div>
          {SHOWN_PRICE_ITEMS.map((p) => {
            const pick = p.id === PICK;
            return (
              <div
                key={p.id}
                className={`${CARD_W} flex flex-col rounded-card p-6 ${pick ? "border border-ink" : "border border-line"}`}
              >
                <div className="flex items-center gap-2">
                  <p className="text-lg font-bold">{p.name}</p>
                  {pick && <span className="text-sm font-semibold text-ink">추천</span>}
                </div>
                <Price price={p.price} unit="1건" />
                {p.id === "basic" && (
                  <p className="mt-1 text-sm font-semibold text-ink tabular-nums">
                    첫 구매 {fmtWon(FIRST_PRICE)}원
                  </p>
                )}
                <Lines lines={p.lines} />
                <Pending />
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">부가세 포함</p>
        {/* 카드 안 버튼 대신 카드 묶음 아래 주 버튼 하나 (P-012 F, design-opinion 1장 6번). 결제를 열면 카드마다 버튼을 다시 넣는다 */}
        <div className="mt-8 flex justify-center">
          <Link
            href="/create"
            className="press inline-flex h-12 w-full items-center justify-center rounded-btn bg-brand-700 px-10 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900 sm:w-auto"
          >
            무료로 만들어 보기
          </Link>
        </div>
      </div>
    </div>
  );
}
