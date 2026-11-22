"use client";

import Link from "next/link";
import { UPCOMING_LABEL } from "@/config/site";
import { useState, type ReactNode } from "react";
import {
  ANNUAL_DISCOUNT,
  CREDIT_USES,
  PLAN_CARDS,
  SINGLE_PURCHASES,
  annualMonthlyPrice,
  annualPrice,
  bundleLines,
  cardsAllowed,
  fmtCredits,
  fmtWon,
  hasPerk,
  type PlanCard,
} from "@/lib/credits/plans";

/**
 * 요금제 카드 + 건당 구매 + 자세한 비교표 + 크레딧 쓰는 곳 (요금제 화면·첫 화면이 같이 씀).
 * 2026-11-18 스타터·프로·울트라 (lib/credits/plans.ts 가 숫자의 한 곳). 카드에는 크레딧 대신 한 달 꾸러미와 누구에게 맞는지를 보여 준다.
 * 결제는 아직 없어서 유료 버튼은 "결제 준비 중" — 누를 수 없는 버튼이라 회색 (2026-11-18 디자인 점검: 주황이면 눌러야 할 버튼처럼 보임).
 * 울트라는 가격 대신 "별도 문의" (문의 받을 곳은 아직 미정이라 "문의 준비 중").
 * 월간 / 연간 결제 고르기 (2026-11-18 사용자 지시 "연간·월간 선택 때 요금이 달라지게, 비율을 재서") — 연간 15% 할인(ANNUAL_DISCOUNT),
 * 연간을 고르면 월 환산 가격 + 1년 요금. 크레딧·꾸러미는 같다 (매달 채움). 건당 구매·추가 크레딧은 그대로.
 */

type Cycle = "month" | "year";

/** 고른 결제 주기의 월 가격 (연간이면 월 환산) */
const monthly = (p: PlanCard, c: Cycle) =>
  c === "year" ? annualMonthlyPrice(p) : p.price;
const priceText = (p: PlanCard, c: Cycle) =>
  p.price === null
    ? "별도 문의"
    : p.price
      ? `월 ${fmtWon(monthly(p, c) ?? p.price)}원`
      : "무료";
const PRINT_SIZES = "포스터 · X배너 · 현수막 · A4 · SNS";

const ROWS: { label: string; value: (p: PlanCard) => string }[] = [
  {
    label: "인스타 카드뉴스",
    value: (p) =>
      p.price === null
        ? "협의"
        : p.bundle.cards
          ? `${p.bundle.cards}세트`
          : "—",
  },
  {
    label: "홍보물 (포스터·배너 등)",
    value: (p) =>
      p.price === null
        ? "협의"
        : `${p.bundle.promos}장${p.id === "free" ? " (가입 시 1회)" : ""}`,
  },
  {
    label: "수정·다시 만들기",
    value: (p) =>
      p.price === null ? "협의" : p.bundle.edits ? `${p.bundle.edits}번` : "—",
  },
  {
    label: "월 크레딧",
    value: (p) =>
      p.price === null
        ? "맞춤"
        : p.id === "free"
          ? `${fmtCredits(p.credits)} (가입 시 1회)`
          : fmtCredits(p.credits),
  },
  {
    label: "만들 수 있는 것",
    value: (p) =>
      cardsAllowed(p.id) ? `카드뉴스 · ${PRINT_SIZES}` : PRINT_SIZES,
  },
  { label: "저장 화질", value: (p) => p.quality },
  { label: "만든 디자인 보관", value: (p) => p.keep },
  { label: "남은 크레딧 이월", value: (p) => p.rollover },
  {
    label: "추가 1,000크레딧",
    value: (p) =>
      p.topUp ? `${fmtWon(p.topUp)}원` : p.price === null ? "계약 단가" : "—",
  },
  {
    label: "시장 조사 (평균 가격·다른 가게 참고)",
    value: (p) => (hasPerk(p.id, "research") ? "가능" : "—"),
  },
];

const DISABLED_BTN =
  "inline-flex items-center justify-center rounded-btn border border-line bg-subtle font-medium text-muted";

/**
 * 월간 ⇄ 연간 스위치 (2026-11-18 사용자 지시 "요런 느낌의 UI, 색감은 우리 사이트 그대로, 직관적으로" — 레퍼런스는 어두운 요금제 화면의
 * 오른쪽 '월간 ◯ 연간 최대 ○% 할인' 알약). 우리 색: 흰 알약 + 1px 선, 켜지면 먹색 트랙, 할인 글자만 주황(brand-700).
 * 글자(월간·연간)를 눌러도 바뀐다. 움직임 줄이기 설정이면 미끄러짐 없이 바로.
 */
function CycleSwitch({ cycle, onChange }: { cycle: Cycle; onChange: (c: Cycle) => void }) {
  const year = cycle === "year";
  const label = (c: Cycle, text: string) => (
    <button
      type="button"
      onClick={() => onChange(c)}
      aria-pressed={cycle === c}
      className={`inline-flex h-11 items-center px-1 text-sm ${cycle === c ? "font-bold text-ink" : "font-medium text-muted hover:text-ink"}`}
    >
      {text}
    </button>
  );
  return (
    <div className="inline-flex h-14 items-center gap-2 self-start rounded-full border border-line bg-white px-4 md:self-auto">
      {label("month", "월간")}
      <button
        type="button"
        role="switch"
        aria-checked={year}
        aria-label="연간 결제"
        onClick={() => onChange(year ? "month" : "year")}
        className="inline-flex h-11 items-center"
      >
        <span className={`relative h-7 w-12 rounded-full transition-colors duration-200 motion-reduce:transition-none ${year ? "bg-ink" : "bg-line"}`}>
          <span
            className={`absolute left-1 top-1 size-5 rounded-full bg-white shadow-float transition-transform duration-200 ease-out motion-reduce:transition-none ${year ? "translate-x-5" : "translate-x-0"}`}
          />
        </span>
      </button>
      {label("year", "연간")}
      <span className="ml-1 whitespace-nowrap text-sm font-bold text-brand-700">{Math.round(ANNUAL_DISCOUNT * 100)}% 할인</span>
    </div>
  );
}

/**
 * heading = 왼쪽 제목 묶음 (요금제 화면 h1 · 첫 화면 h2). 오른쪽에 월간/연간 스위치, 휴대폰에서는 제목 아래로.
 */
export function PlanTable({ heading }: { heading?: ReactNode }) {
  const [cycle, setCycle] = useState<Cycle>("month");
  return (
    <div className="space-y-16">
      <div>
        <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>{heading}</div>
          <CycleSwitch cycle={cycle} onChange={setCycle} />
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          {PLAN_CARDS.map((p) => {
            const pick = p.id === "starter";
            return (
              <div
                key={p.id}
                className={`flex flex-col rounded-card p-6 ${pick ? "border-2 border-brand-500" : "border border-line"}`}
              >
                <div className="flex items-center gap-2">
                  <p className="text-lg font-bold">{p.name}</p>
                  {pick && (
                    <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-medium text-brand-700">
                      추천
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted">{p.who}</p>
                <p className="mt-4">
                  {p.price ? (
                    <>
                      <span className="text-2xl font-bold tabular-nums">
                        {fmtWon(monthly(p, cycle) ?? p.price)}
                      </span>
                      <span className="text-sm font-medium">원</span>
                      <span className="ml-1 text-sm text-muted">/ 월</span>
                    </>
                  ) : (
                    <span className="text-2xl font-bold">
                      {p.price === null ? "별도 문의" : "무료"}
                    </span>
                  )}
                </p>
                {cycle === "year" && p.price ? (
                  <p className="mt-1 text-sm text-muted tabular-nums">
                    <s>{fmtWon(p.price)}원</s> · 1년{" "}
                    {fmtWon(annualPrice(p) ?? 0)}원 한 번에
                  </p>
                ) : null}
                <ul className="mt-4 space-y-1.5 text-sm font-medium text-ink">
                  {(p.price === null
                    ? ["필요한 만큼 크레딧 협의"]
                    : bundleLines(p.bundle)
                  ).map((l) => (
                    <li key={l} className="flex items-center gap-2">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                        aria-hidden
                      />
                      {l}
                    </li>
                  ))}
                </ul>
                <ul className="mt-5 flex-1 space-y-2.5 border-t border-line-soft pt-5 text-sm text-body">
                  <li>
                    ✓{" "}
                    {cardsAllowed(p.id)
                      ? "모든 크기"
                      : "카드뉴스 빼고 모든 크기"}
                  </li>
                  <li>✓ {p.quality}</li>
                  <li>✓ 보관 {p.keep}</li>
                  {p.rollover !== "—" && <li>✓ 남은 크레딧 {p.rollover}</li>}
                  {p.extra !== "—" && <li>✓ {p.extra}</li>}
                </ul>
                {p.id === "free" ? (
                  <Link
                    href="/login"
                    className="press mt-6 inline-flex h-12 items-center justify-center rounded-btn border border-line bg-white text-base font-medium text-ink hover:bg-subtle"
                  >
                    시작하기
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    className={`mt-6 h-12 text-base ${DISABLED_BTN}`}
                  >
                    {p.price === null ? "문의 준비 중" : "결제 준비 중"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="text-lg font-bold">한 번만 필요할 때</h3>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {SINGLE_PURCHASES.map((s) => (
            <div
              key={s.id}
              className="flex flex-col justify-between gap-4 rounded-card border border-line p-6"
            >
              <div>
                <p className="text-base font-bold">{s.name}</p>
                <p className="mt-1 text-sm text-body">{s.lines.join(" · ")}</p>
              </div>
              <div className="flex items-center justify-between gap-4">
                <p>
                  <span className="text-2xl font-bold tabular-nums">
                    {fmtWon(s.price)}
                  </span>
                  <span className="text-sm font-medium">원</span>
                </p>
                <button
                  type="button"
                  disabled
                  className={`h-11 px-4 text-sm ${DISABLED_BTN}`}
                >
                  결제 준비 중
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-lg font-bold">요금제 비교</h3>
        <div className="mt-4 overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-subtle">
              <tr>
                <th className="px-4 py-3 font-medium text-muted"> </th>
                {PLAN_CARDS.map((p) => (
                  <th key={p.id} className="px-4 py-3 font-bold text-ink">
                    {p.name}
                    <span className="block text-xs font-medium text-muted">
                      {priceText(p, cycle)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {ROWS.map((r) => (
                <tr key={r.label}>
                  <th className="px-4 py-3 font-medium text-body">{r.label}</th>
                  {PLAN_CARDS.map((p) => (
                    <td key={p.id} className="px-4 py-3 text-body">
                      {r.value(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          가격은 부가세 포함 ·{" "}
          {cycle === "year"
            ? "1년 요금을 한 번에 결제, 크레딧은 매달 채움"
            : "매달 자동 결제"}{" "}
          · 한 달 크레딧은 어느 상품에나 나눠 쓸 수 있음 · 상세페이지·쿠폰은 {UPCOMING_LABEL}
        </p>
      </div>

      <div>
        <h3 className="text-lg font-bold">크레딧 쓰는 곳</h3>
        <ul className="mt-4 divide-y divide-line-soft rounded-card border border-line">
          {CREDIT_USES.map((u) => (
            <li
              key={u.label}
              className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
            >
              <span className="text-body">{u.label}</span>
              <span className="shrink-0 font-bold tabular-nums">
                {u.credits ? `${fmtCredits(u.credits)}크레딧` : "무료"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
