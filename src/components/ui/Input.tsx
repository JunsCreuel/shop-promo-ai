import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

/** 입력 칸 공통 모양 (Input, Textarea, Select 가 같이 씀) */
export function fieldClasses(invalid?: boolean) {
  return cn(
    "w-full rounded-xl border bg-surface px-3.5 text-[16px] text-ink placeholder:text-muted/70",
    "transition-colors focus:outline-none focus:ring-2 focus:ring-brand-200",
    "disabled:bg-subtle disabled:text-muted",
    invalid ? "border-red-400 focus:border-red-500" : "border-line focus:border-brand-500",
  );
}

type InputProps = ComponentProps<"input"> & {
  /** 오류가 있으면 빨간 테두리 */
  invalid?: boolean;
};

/** 한 줄 입력. 휴대폰에서 확대되지 않도록 글자 크기 16px. */
export function Input({ invalid, className, ...rest }: InputProps) {
  return <input className={cn(fieldClasses(invalid), "h-11", className)} aria-invalid={invalid || undefined} {...rest} />;
}
