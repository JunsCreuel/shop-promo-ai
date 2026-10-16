"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * 가게 페이지 미리보기 틀. "휴대폰"(390px)과 "넓은 화면"을 바꿔 볼 수 있다.
 * 템플릿은 화면 너비가 아니라 틀 너비(@container)에 맞춰 바뀌므로, 틀 안의 모습이 손님 화면과 같다.
 * children 은 서버에서 그린 템플릿.
 */
export function PreviewFrame({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<"phone" | "wide">("phone");
  return (
    <div>
      <div role="radiogroup" aria-label="미리보기 크기" className="mb-3 hidden gap-1 rounded-xl bg-subtle p-1 md:inline-flex">
        {(
          [
            ["phone", "휴대폰"],
            ["wide", "넓은 화면"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              "min-h-10 rounded-lg px-4 text-sm font-semibold",
              mode === value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className={cn(
          "mx-auto h-[720px] max-h-[80vh] overflow-y-auto overscroll-contain border border-line bg-white shadow-sm",
          mode === "phone" ? "w-full max-w-[390px] rounded-[28px]" : "w-full rounded-2xl",
        )}
        data-testid="preview-frame"
      >
        {children}
      </div>
    </div>
  );
}
