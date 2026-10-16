"use client";

import type { ReactNode } from "react";
import { CopyButton } from "@/components/ui";
import { cn } from "@/lib/utils/cn";
import { charCount, normalizeForPaste } from "../lib/captions";

/**
 * 붙여 넣을 글 미리보기 + 복사 버튼.
 * 글은 언제나 글자로만 그린다(HTML 로 넣지 않음). 복사하는 글은 붙여 넣기 좋게 정리한다.
 */
export function CopyBlock({
  title,
  text,
  copyLabel = "복사",
  max,
  hint,
  disabled = false,
  testId,
  className,
}: {
  title: ReactNode;
  text: string;
  copyLabel?: string;
  /** 글자 수 한도 (넘으면 빨갛게) */
  max?: number;
  hint?: ReactNode;
  /** true 면 복사 버튼을 막는다 (예: 불만 리뷰 확인 전) */
  disabled?: boolean;
  testId?: string;
  className?: string;
}) {
  const clean = normalizeForPaste(text);
  const count = charCount(clean);
  const over = max !== undefined && count > max;

  return (
    <div className={cn("rounded-xl border border-line bg-subtle/60", className)} data-testid={testId}>
      <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2">
        <span className="text-sm font-semibold text-ink">{title}</span>
        <span className={cn("text-xs", over ? "font-semibold text-red-600" : "text-muted")}>
          {count.toLocaleString("ko-KR")}자{max !== undefined && ` / ${max.toLocaleString("ko-KR")}자`}
        </span>
      </div>
      <p className="px-3.5 py-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words text-ink" data-testid={testId ? `${testId}-text` : undefined}>
        {clean || <span className="text-muted">(비어 있어요)</span>}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 pb-3">
        <div className="min-w-0 text-xs leading-relaxed text-muted">{over ? "글자 수가 너무 많아요. 조금 줄여 주세요." : hint}</div>
        {disabled ? (
          <span className="text-xs text-muted">확인 후 복사할 수 있어요</span>
        ) : (
          <CopyButton text={clean} label={copyLabel} size="md" className="shrink-0" />
        )}
      </div>
    </div>
  );
}
