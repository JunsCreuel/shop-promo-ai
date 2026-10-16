import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 가로 꽉 채우기 (휴대폰 화면에서 자주 씀) */
  block?: boolean;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 disabled:bg-brand-300",
  secondary: "bg-surface text-ink border border-line hover:bg-subtle active:bg-line disabled:text-muted",
  ghost: "bg-transparent text-brand-700 hover:bg-brand-50 active:bg-brand-100 disabled:text-muted",
  danger: "bg-red-600 text-white hover:bg-red-700 active:bg-red-800 disabled:bg-red-300",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm rounded-lg",
  md: "h-11 px-4 text-[15px] rounded-xl",
  lg: "h-13 px-5 text-base rounded-xl",
};

/** 버튼 모양 클래스 (Link 등 다른 요소에 버튼 모양을 입힐 때) */
export function buttonClasses({ variant = "primary", size = "md", block = false }: ButtonStyleOptions = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 font-semibold transition-colors select-none",
    "disabled:cursor-not-allowed",
    VARIANTS[variant],
    SIZES[size],
    block && "w-full",
  );
}

type ButtonProps = ComponentProps<"button"> &
  ButtonStyleOptions & {
    /** true 면 빙글빙글 표시 + 누를 수 없음 */
    loading?: boolean;
  };

export function Button({ variant, size, block, loading = false, className, children, disabled, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonClasses({ variant, size, block }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & ButtonStyleOptions & { children: ReactNode };

/** 버튼처럼 생긴 링크 */
export function ButtonLink({ variant, size, block, className, ...rest }: ButtonLinkProps) {
  return <Link className={cn(buttonClasses({ variant, size, block }), className)} {...rest} />;
}
