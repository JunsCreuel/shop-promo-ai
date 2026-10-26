import Link from "next/link";
import { CREDIT_USES, PLAN_CARDS, fmtCredits, perDesignWon, type PlanCard } from "@/lib/credits/plans";

/**
 * 요금제 카드 + 자세한 비교표 + 크레딧 쓰는 곳 (요금제 화면·첫 화면이 같이 씀).
 * 결제는 아직 없어서 유료 요금제 버튼은 "결제 준비 중".
 */

const won = (n: number) => n.toLocaleString("ko-KR");
const STYLE_TEXT: Record<PlanCard["styles"], string> = { auto: "추천 스타일만", guide: "가이드·트렌디 스타일 11종", all: "전체 + 매장 배너형" };

const ROWS: { label: string; value: (p: PlanCard) => string }[] = [
  { label: "월 크레딧", value: (p) => (p.id === "free" ? `${fmtCredits(p.credits)} (가입 시 1회)` : fmtCredits(p.credits)) },
  { label: "이 정도 만들 수 있어요", value: (p) => p.example },
  { label: "배너 1장당", value: (p) => (p.price ? `약 ${won(perDesignWon(p))}원` : "—") },
  { label: "디자인 스타일", value: (p) => STYLE_TEXT[p.styles] },
  { label: "크기", value: (p) => (p.sizes === "xbanner" ? "X배너만" : "X배너 · 현수막 · 포스터 · A4 · SNS") },
  { label: "저장 화질", value: (p) => p.quality },
  { label: "만든 디자인 보관", value: (p) => p.keep },
  { label: "남은 크레딧 이월", value: (p) => p.rollover },
  { label: "추가 2,000크레딧", value: (p) => (p.topUp ? `${won(p.topUp)}원` : p.price ? "스탠다드로 올리기" : "—") },
  { label: "시장 조사 (평균 가격·다른 가게 참고)", value: (p) => (p.id === "standard" || p.id === "pro" ? "가능" : "—") },
  { label: "카드뉴스 · 블로그", value: (p) => p.extra },
];

export function PlanTable() {
  return (
    <div className="space-y-16">
      <div className="grid gap-4 md:grid-cols-4">
        {PLAN_CARDS.map((p) => {
          const pick = p.id === "standard";
          return (
            <div key={p.id} className={`flex flex-col rounded-card p-6 ${pick ? "border-2 border-brand-500" : "border border-line"}`}>
              <div className="flex items-center gap-2">
                <p className="text-lg font-bold">{p.name}</p>
                {pick && <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-medium text-brand-700">추천</span>}
              </div>
              <p className="mt-4">
                {p.price ? (
                  <>
                    <span className="text-2xl font-bold tabular-nums">{won(p.price)}</span>
                    <span className="text-sm font-medium">원</span>
                    <span className="ml-1 text-sm text-muted">/ 월</span>
                  </>
                ) : (
                  <span className="text-2xl font-bold">무료</span>
                )}
              </p>
              <p className="mt-1 text-sm font-medium text-brand-700">
                {fmtCredits(p.credits)}크레딧 · {p.example}
              </p>
              {p.price > 0 && <p className="mt-1 text-xs text-muted tabular-nums">배너 1장당 약 {won(perDesignWon(p))}원</p>}
              <ul className="mt-5 flex-1 space-y-2.5 border-t border-line-soft pt-5 text-sm text-body">
                <li>✓ {STYLE_TEXT[p.styles]}</li>
                <li>✓ {p.sizes === "xbanner" ? "X배너" : "모든 크기"}</li>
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
                  className={`mt-6 inline-flex h-12 items-center justify-center rounded-btn text-base font-medium opacity-60 ${pick ? "bg-brand-700 text-white" : "border border-line bg-white text-ink"}`}
                >
                  결제 준비 중
                </button>
              )}
            </div>
          );
        })}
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
                    <span className="block text-xs font-medium text-muted">{p.price ? `월 ${won(p.price)}원` : "무료"}</span>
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
        <p className="mt-3 text-xs text-muted">가격은 부가세 별도 · 매달 자동 결제</p>
      </div>

      <div>
        <h3 className="text-lg font-bold">크레딧 쓰는 곳</h3>
        <ul className="mt-4 divide-y divide-line-soft rounded-card border border-line">
          {CREDIT_USES.map((u) => (
            <li key={u.label} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <span className="text-body">{u.label}</span>
              <span className="shrink-0 font-bold tabular-nums">{u.credits ? `${fmtCredits(u.credits)}크레딧` : "무료"}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
