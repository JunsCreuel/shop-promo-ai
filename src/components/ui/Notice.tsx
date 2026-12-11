import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type NoticeTone = "info" | "success" | "warning" | "danger";

/** DESIGN.md 6장 (P-012): 모두 subtle 바탕 + ink 글자, 오류만 danger 글자 (amber·red·emerald 원색 없음). 이름(tone)은 쓰는 곳 그대로 둠 */
const TONES: Record<NoticeTone, string> = {
  info: "text-ink",
  success: "text-ink",
  warning: "text-ink",
  danger: "text-danger",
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
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "rounded-btn bg-subtle px-4 py-3 text-sm leading-relaxed",
        TONES[tone],
        className,
      )}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={cn(Boolean(title) && "mt-1")}>{children}</div>}
    </div>
  );
}
