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

/**
 * DESIGN.md 6장 (P-012 공용 부품 한 벌): 주(primary) = brand-700 · 한 화면 하나 / 보조(secondary) = 흰 바탕 1px line /
 * 글자(ghost) = 바탕·테두리 없음 body → 호버 ink / 위험(danger) = danger. 모서리는 모두 8(rounded-btn), 굵기 600.
 */
const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 disabled:bg-brand-300",
  secondary: "bg-surface text-ink border border-line hover:bg-subtle active:bg-line-soft disabled:text-muted",
  ghost: "bg-transparent text-body hover:bg-subtle hover:text-ink active:bg-line-soft disabled:text-muted",
  danger: "bg-danger text-white hover:bg-danger/90 active:bg-danger/80 disabled:bg-danger/40",
};

/** 높이: 작은 40(모바일 최소 44) · 보통 44 · 큰 48 (휴대폰 아래 띠·히어로). 글자: 작은 14 · 그 밖 16 */
const SIZES: Record<ButtonSize, string> = {
  sm: "h-10 max-sm:min-h-11 px-3 text-sm",
  md: "h-11 px-4 text-base",
  lg: "h-12 px-5 text-base",
};

/** 버튼 모양 클래스 (Link 등 다른 요소에 버튼 모양을 입힐 때) */
export function buttonClasses({ variant = "primary", size = "md", block = false }: ButtonStyleOptions = {}) {
  return cn(
    "press inline-flex max-w-full break-keep text-center leading-snug items-center justify-center gap-2 rounded-btn font-semibold transition-colors select-none",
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
