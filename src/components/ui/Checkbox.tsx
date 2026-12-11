import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type CheckboxProps = Omit<ComponentProps<"input">, "type"> & {
  label: ReactNode;
  /** 라벨 아래 작은 설명 */
  description?: ReactNode;
};

/** 체크박스 + 라벨 (라벨을 눌러도 체크됨) */
export function Checkbox({ label, description, className, id, ...rest }: CheckboxProps) {
  return (
    // 누르는 칸 44 (DESIGN.md 6장), 글자 16 · 설명 14 muted. 체크 표시는 고른 상태 작은 표시라 brand-700
    <label
      htmlFor={id}
      className={cn("flex min-h-11 cursor-pointer items-start gap-3 py-2.5", className)}
    >
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 h-5 w-5 shrink-0 rounded border-line accent-brand-700"
        {...rest}
      />
      <span className="text-base leading-snug">
        <span className="text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-muted">{description}</span>}
      </span>
    </label>
  );
}
