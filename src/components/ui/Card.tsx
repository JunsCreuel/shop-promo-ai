import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface CardProps {
  /** 카드 제목 (없어도 됨) */
  title?: ReactNode;
  description?: ReactNode;
  /** 제목 오른쪽 버튼 등 */
  actions?: ReactNode;
  /** 안쪽 여백 없이 (목록을 꽉 채울 때) */
  flush?: boolean;
  className?: string;
  children?: ReactNode;
}

/** 흰 바탕 상자 */
export function Card({
  title,
  description,
  actions,
  flush = false,
  className,
  children,
}: CardProps) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
        className,
      )}
    >
      {(title || actions) && (
        <header
          className={cn(
            "flex items-start justify-between gap-3",
            flush ? "px-5 pt-5 pb-3" : "px-5 pt-5",
          )}
        >
          <div className="min-w-0">
            {title && <h2 className="text-[17px] font-bold text-ink">{title}</h2>}
            {description && (
              <p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>
            )}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </header>
      )}
      <div className={cn(!flush && "p-5", !flush && Boolean(title || actions) && "pt-4")}>
        {children}
      </div>
    </section>
  );
}
