import type { ReactNode } from "react";

/** 펼쳐 보는 줄: 제목을 누르면 아래가 열린다 (브라우저 기본 details 라 키보드와 화면 읽기가 그대로 됨) */
export function Fold({ label, children, className = "border-line" }: { label: ReactNode; children: ReactNode; /** 줄 색 */ className?: string }) {
  return (
    <details className={`group border-b ${className}`}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-bold md:text-lg [&::-webkit-details-marker]:hidden">
        <span className="break-keep">{label}</span>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden>
          <path d="M3 6l5 5 5-5" />
        </svg>
      </summary>
      {children}
    </details>
  );
}
