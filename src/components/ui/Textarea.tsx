import type { ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";
import { fieldClasses } from "./Input";

type TextareaProps = ComponentProps<"textarea"> & { invalid?: boolean };

/** 여러 줄 입력 */
export function Textarea({ invalid, className, rows = 4, ...rest }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      className={cn(fieldClasses(invalid), "py-2.5 leading-relaxed", className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}
