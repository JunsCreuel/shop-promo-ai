/**
 * 닫기 · 빼기 표시 = 검정 동그라미 안 굵은 흰 X (2026-12-07 대표: 손님 피드백 "회색 x 자체가 너무 밋밋하다, 이런 직관적인 ui" — 검정 원 + 흰 X 그림).
 * 버튼 안에 넣는다 (누르는 자리는 버튼이 44px 로). 색은 currentColor = 동그라미.
 */
export function CloseMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
      className={`shrink-0 ${className}`}
    >
      <circle cx="12" cy="12" r="12" fill="currentColor" />
      <path
        d="M8.2 8.2l7.6 7.6M15.8 8.2l-7.6 7.6"
        stroke="#fff"
        strokeWidth="2.9"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
