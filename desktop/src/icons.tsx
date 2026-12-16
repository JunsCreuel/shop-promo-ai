import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** 프로그램 화면에만 쓰는 선 아이콘 */
const PATHS = {
  undo: <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
  redo: <path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />,
  play: <path d="M7 4.5v15l12-7.5-12-7.5Z" fill="currentColor" />,
  pause: <path d="M8 5v14M16 5v14" strokeWidth={4} />,
  stepBack: <path d="M7 6v12M18 6l-7 6 7 6" />,
  stepNext: <path d="M17 6v12M6 6l7 6-7 6" />,
  full: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  music: (
    <>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  bookmark: <path d="M7 3h10v18l-5-4-5 4V3Z" />,
  sliders: (
    <>
      <path d="M4 8h8M18 8h2M4 16h2M12 16h8" />
      <circle cx="15" cy="8" r="2.5" />
      <circle cx="9" cy="16" r="2.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  align: <path d="M4 6h16M4 12h10M4 18h13" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={3} />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="1.5" fill="currentColor" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="1.5" />
      <path d="M8 11V7.5a4 4 0 0 1 7.6-1.7" />
    </>
  ),
  chevron: <path d="m5 9 7 7 7-7" strokeWidth={2.4} />,
  right: <path d="M4 12h16M14 6l6 6-6 6" />,
  down: <path d="m5 9 7 7 7-7" />,
  strip: (
    <>
      <rect x="3" y="7" width="18" height="10" rx="1" />
      <path d="M9 7v10M15 7v10" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export function Mark({ name, className }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={cn("h-5 w-5 shrink-0", className)} aria-hidden>
      {PATHS[name]}
    </svg>
  );
}
