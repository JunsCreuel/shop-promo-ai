import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface FormFieldProps {
  label: ReactNode;
  /** 안쪽 입력 칸의 id (라벨을 누르면 그 칸으로) */
  htmlFor?: string;
  /** 칸 아래 도움말 */
  help?: ReactNode;
  /** 오류 문장 (있으면 도움말 대신 빨갛게) */
  error?: ReactNode;
  required?: boolean;
  /** 라벨 오른쪽 (글자 수 등) */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** 라벨 + 입력 칸 + 도움말/오류 묶음 */
export function FormField({
  label,
  htmlFor,
  help,
  error,
  required,
  aside,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[15px] font-semibold text-ink">
          {label}
          {required && <span className="ml-1 text-sm font-normal text-brand-600">(필수)</span>}
        </label>
        {aside && <span className="text-sm text-muted">{aside}</span>}
      </div>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : (
        help && <p className="text-sm leading-relaxed text-muted">{help}</p>
      )}
    </div>
  );
}
