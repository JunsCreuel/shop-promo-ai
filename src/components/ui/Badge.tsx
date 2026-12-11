import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

/** DESIGN.md 6장 (P-012): subtle 바탕 + 1px line-soft, 글자 ink(보조 muted · 위험 danger). brand = 고른 상태 작은 표시만. 원색 팔레트 없음 */
const TONES: Record<BadgeTone, string> = {
  neutral: "bg-subtle text-muted border-line-soft",
  brand: "bg-brand-50 text-brand-700 border-brand-100",
  success: "bg-subtle text-ink border-line-soft",
  warning: "bg-subtle text-ink border-line-soft",
  danger: "bg-subtle text-danger border-line-soft",
  info: "bg-subtle text-ink border-line-soft",
};

/** 작은 상태 표시. 예: <Badge tone="success">공개 중</Badge> */
export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-btn border px-2 py-0.5 text-sm font-semibold whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
