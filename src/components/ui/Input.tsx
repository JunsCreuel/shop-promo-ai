import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * 입력 칸 공통 모양 (Input, Textarea, Select 가 같이 씀). DESIGN.md 6장: 1px line · 모서리 8 · 글자 16 ·
 * 선택되면 2px ink 테두리(1px 테두리 + 1px 고리, 빛 번짐 없음) · 오류면 danger.
 */
export function fieldClasses(invalid?: boolean) {
  return cn(
    "w-full rounded-btn border bg-surface px-3.5 text-base text-ink placeholder:text-muted/70",
    "transition-colors focus:outline-none focus:ring-1",
    "disabled:bg-subtle disabled:text-muted",
    invalid
      ? "border-danger focus:border-danger focus:ring-danger"
      : "border-line focus:border-ink focus:ring-ink",
  );
}

type InputProps = ComponentProps<"input"> & {
  /** 오류가 있으면 빨간 테두리 */
  invalid?: boolean;
};

/** 한 줄 입력. 휴대폰에서 확대되지 않도록 글자 크기 16px. */
export function Input({ invalid, className, ...rest }: InputProps) {
  return (
    <input
      className={cn(fieldClasses(invalid), "h-12", className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}
