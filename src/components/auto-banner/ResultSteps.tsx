"use client";

/**
 * 결과 화면 위 세 칸 (P-020 B, 2026-11-28 대표 문서 3 "시안 고르기 → 글 고치기 · 이 시안 다시 만들기 → 크기 고르고 내려받기, 세 칸으로 위에서 · 지금 어느 단계인지 항상").
 * 위에 붙어(sticky) 스크롤해도 보이고, 누르면 그 자리로 간다. 단계 = 0 고르기(아직 시안을 안 고름) · 1 고치기(고름) · 2 다운로드(한 번 받음).
 * 지금 칸 = 주황(brand-700) 동그라미 (P-020 D 대표 "포인트 컬러 주황이 빠졌어"), 지난 칸 = ink 체크, 남은 칸 = 회색 테두리.
 */
export const RESULT_STEPS = ["시안 고르기", "고치기", "다운로드"] as const;

export function ResultSteps({ stage, onGo }: { stage: 0 | 1 | 2; onGo?: (i: 0 | 1 | 2) => void }) {
  return (
    <nav
      aria-label="결과 단계"
      className="sticky top-0 z-10 rounded-card border border-line-soft bg-white px-1 sm:px-2"
    >
      <ol className="grid h-14 grid-cols-3">
        {RESULT_STEPS.map((label, n) => {
          const i = n as 0 | 1 | 2;
          const done = i < stage;
          const on = i === stage;
          return (
            <li key={label} className="relative flex">
              {/* 칸 사이 › (지나온 쪽은 ink) */}
              {i > 0 && (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`absolute -left-[7px] top-1/2 -translate-y-1/2 ${done || on ? "text-ink" : "text-faint"}`}
                  aria-hidden
                >
                  <path d="m8 5 5 5-5 5" />
                </svg>
              )}
              <button
                type="button"
                onClick={() => onGo?.(i)}
                aria-current={on ? "step" : undefined}
                className="press flex flex-1 items-center justify-center gap-2 rounded-btn hover:bg-subtle"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${on ? "bg-brand-700 text-white" : done ? "bg-ink text-white" : "border border-line text-muted"}`}
                  aria-hidden
                >
                  {done ? (
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </span>
                <span
                  className={`whitespace-nowrap text-sm ${on ? "font-semibold text-ink" : done ? "text-body" : "text-muted"}`}
                >
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
