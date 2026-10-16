"use client";

import { useId } from "react";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/utils/cn";
import type { SlugStatus } from "./useSlugCheck";

/** 입력하는 동안 주소 모양으로 다듬는다: 대문자 → 소문자, 공백·밑줄 → 하이픈, 그 밖의 글자는 뺀다 */
export function tidySlugInput(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 40);
}

/**
 * 가게 주소 입력 칸: "서비스주소/s/" 뒤에 붙을 부분 + 쓸 수 있는지 표시 + 추천 주소.
 */
export function SlugField({
  value,
  onChange,
  status,
  suggestions,
  appUrl,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  status: SlugStatus;
  suggestions: string[];
  appUrl: string;
  error?: string;
}) {
  const id = useId();
  const prefix = `${appUrl.replace(/^https?:\/\//, "")}/s/`;
  const shown = error ?? (status.state === "bad" ? status.message : undefined);
  return (
    <FormField
      label="가게 주소"
      htmlFor={id}
      required
      error={shown}
      help="영어 소문자, 숫자, 하이픈(-)으로 3~40자. 네이버 플레이스·인스타그램에 걸 주소예요. 짧고 읽기 쉬운 게 좋아요."
    >
      <div className={cn("flex items-stretch overflow-hidden rounded-xl border bg-surface focus-within:ring-2 focus-within:ring-brand-200", shown ? "border-red-400" : "border-line")}>
        <span className="flex max-w-[45%] items-center truncate border-r border-line bg-subtle px-3 text-sm text-muted" title={prefix}>
          {prefix}
        </span>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(tidySlugInput(e.target.value))}
          placeholder="yeppeo-skin"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
          aria-invalid={Boolean(shown) || undefined}
          className="h-11 min-w-0 flex-1 bg-transparent px-3 text-[16px] text-ink placeholder:text-muted/70 focus:outline-none"
          aria-describedby={`${id}-status`}
        />
      </div>
      <p id={`${id}-status`} className="flex min-h-5 items-center gap-1.5 text-sm" aria-live="polite">
        {status.state === "checking" && (
          <>
            <Spinner className="h-4 w-4 text-muted" />
            <span className="text-muted">{status.message}</span>
          </>
        )}
        {status.state === "ok" && (
          <>
            <Icon name="check" className="h-4 w-4 text-brand-700" />
            <span className="text-brand-800" data-testid="slug-ok">
              {status.message}
            </span>
          </>
        )}
      </p>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">추천:</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(s)}
              className={cn(
                "min-h-9 rounded-full border px-3 py-1 text-sm",
                s === value ? "border-brand-600 bg-brand-50 font-semibold text-brand-800" : "border-line bg-surface hover:bg-subtle",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </FormField>
  );
}
