import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type NoticeTone = "info" | "success" | "warning" | "danger";

const TONES: Record<NoticeTone, string> = {
  info: "bg-brand-50 border-brand-200 text-brand-900",
  success: "bg-emerald-50 border-emerald-200 text-emerald-900",
  warning: "bg-amber-50 border-amber-200 text-amber-900",
  danger: "bg-red-50 border-red-200 text-red-900",
};

/** 화면 안에 고정으로 보이는 안내 상자 (팝업이 아님). */
export function Notice({
  tone = "info",
  title,
  className,
  children,
}: {
  tone?: NoticeTone;
  title?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("rounded-xl border px-4 py-3 text-[15px] leading-relaxed", TONES[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn(Boolean(title) && "mt-1", "text-sm")}>{children}</div>}
    </div>
  );
}
