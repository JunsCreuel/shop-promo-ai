import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";
import { fieldClasses } from "./Input";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

type SelectProps = ComponentProps<"select"> & {
  invalid?: boolean;
  /** options 를 주면 <option> 을 대신 만들어 준다 (children 도 가능) */
  options?: SelectOption[];
  /** 맨 위 안내 항목. 예: "선택해 주세요" */
  placeholder?: string;
};

/** 고르기 (휴대폰 기본 선택창을 그대로 씀) */
export function Select({
  invalid,
  className,
  options,
  placeholder,
  children,
  ...rest
}: SelectProps) {
  return (
    <select
      className={cn(fieldClasses(invalid), "h-12 appearance-auto", className)}
      aria-invalid={invalid || undefined}
      {...rest}
    >
      {placeholder !== undefined && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options?.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
      {children}
    </select>
  );
}
