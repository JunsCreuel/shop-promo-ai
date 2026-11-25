/**
 * 만들기 순서 표시 (2026-11-25 P-002 "각 단계에서 지금 무엇을 고를지 · 고른 뒤 어디로 가는지"):
 * 1 고르기(업종·상품·홍보) → 2 내용 적기 → 3 확인(새 홍보물만: 사진·글 고르기). 전단지 같은 예전 엔진은 2단계.
 */
const NAMES = ["고르기", "내용 적기", "확인"] as const;

export function StepBar({ now, total }: { now: 1 | 2 | 3; total: 2 | 3 }) {
  return (
    <ol className="flex gap-2" aria-label="만드는 순서">
      {NAMES.slice(0, total).map((name, i) => {
        const n = i + 1;
        return (
          <li key={name} aria-current={n === now ? "step" : undefined} className="min-w-0 flex-1">
            <span className={`block h-1 rounded-full ${n <= now ? "bg-ink" : "bg-line"}`} aria-hidden />
            <span className={`mt-2 block truncate text-sm ${n === now ? "font-semibold text-ink" : "text-muted"}`}>
              {n} {name}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
