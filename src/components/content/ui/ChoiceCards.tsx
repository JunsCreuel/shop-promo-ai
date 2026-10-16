"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface Choice<V extends string> {
  value: V;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  /** 못 고르는 이유 (disabled 일 때 보임) */
  disabledReason?: string;
}

/**
 * 카드 모양 라디오 버튼 (주제·대상·답글 후보 고르기).
 * 휴대폰에서 누르기 쉽게 카드 전체가 눌리는 칸이다 (높이 44px 이상).
 */
export function ChoiceCards<V extends string>({
  name,
  legend,
  choices,
  value,
  onChange,
  columns = 2,
  testId,
}: {
  name: string;
  legend: ReactNode;
  choices: Choice<V>[];
  value: V | "";
  onChange: (value: V) => void;
  columns?: 1 | 2 | 3;
  testId?: string;
}) {
  const id = useId();
  return (
    <fieldset data-testid={testId}>
      <legend className="mb-2 text-[15px] font-semibold text-ink">{legend}</legend>
      <div className={cn("grid gap-2", columns === 1 ? "grid-cols-1" : columns === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-3")}>
        {choices.map((choice) => {
          const checked = value === choice.value;
          const inputId = `${id}-${choice.value}`;
          return (
            <label
              key={choice.value}
              htmlFor={inputId}
              className={cn(
                "flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border bg-surface px-3.5 py-3 transition-colors",
                checked ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-line hover:bg-subtle/60",
                choice.disabled && "cursor-not-allowed opacity-60 hover:bg-surface",
              )}
            >
              <input
                id={inputId}
                type="radio"
                name={name}
                value={choice.value}
                checked={checked}
                disabled={choice.disabled}
                onChange={() => onChange(choice.value)}
                className="mt-1 h-5 w-5 shrink-0 accent-brand-700"
              />
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-ink">{choice.label}</span>
                {choice.description && <span className="mt-0.5 block text-sm leading-snug text-muted">{choice.description}</span>}
                {choice.disabled && choice.disabledReason && (
                  <span className="mt-0.5 block text-sm leading-snug text-amber-800">{choice.disabledReason}</span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
