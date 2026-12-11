import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./Icon";

/** 화면 맨 위 제목 줄 */
export function PageHeader({
  title,
  description,
  actions,
  backHref,
  backLabel = "뒤로",
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** 있으면 제목 위에 "← 뒤로" 링크 */
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <header className="mb-6">
      {backHref && (
        <Link
          href={backHref}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
        >
          <Icon name="chevronLeft" className="h-4 w-4" />
          {backLabel}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight text-ink">{title}</h1>
          {description && (
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{description}</p>
          )}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
