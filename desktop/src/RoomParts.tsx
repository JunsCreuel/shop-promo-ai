import type { ComponentProps } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/utils/cn";

/** 칸 안의 먹색 동작 (위 "검토 요청"이 주황 주 동작) */
export const Act = ({ className, busy, children, ...rest }: ComponentProps<"button"> & { busy?: boolean }) => (
  <button type="button" aria-busy={busy || undefined} {...rest} disabled={rest.disabled || busy} className={cn("press inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-[7px] bg-ink px-3.5 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-ink/85 disabled:opacity-45 disabled:hover:bg-ink", className)}>
    {busy && <Spinner className="h-4 w-4" />}
    {children}
  </button>
);
export const Line = ({ className, ...rest }: ComponentProps<"button">) => <button type="button" {...rest} className={cn("press inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[7px] border border-line bg-surface px-3.5 text-[13px] font-semibold whitespace-nowrap hover:bg-subtle disabled:opacity-45 disabled:hover:bg-surface", className)} />;
/** 테두리 없는 작은 동작 */
export const Quiet = ({ className, ...rest }: ComponentProps<"button">) => <button type="button" {...rest} className={cn("press inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-[7px] px-2 text-[13px] font-medium whitespace-nowrap hover:bg-brand-50 disabled:opacity-45", className)} />;
export const Tool = ({ label, className, on, ...rest }: ComponentProps<"button"> & { label: string; on?: boolean }) => <button type="button" aria-label={label} title={label} aria-pressed={on} {...rest} className={cn("press grid h-8 w-8 shrink-0 place-items-center rounded-[7px] hover:bg-brand-50 disabled:opacity-45", on && "bg-brand-50 text-brand-500", className)} />;
export const Count = ({ children }: { children: number }) => <span className="inline-grid h-[18px] min-w-[18px] place-items-center rounded-[5px] bg-subtle px-1 text-[11px] leading-none font-semibold text-body tabular-nums">{children}</span>;
export const V = ({ n }: { n: number | string }) => <span className="shrink-0 rounded-[5px] bg-subtle px-1.5 text-[11px] leading-[18px] font-semibold text-body">{typeof n === "number" ? `V${n}` : n}</span>;
/** 요청 번호. 시안의 번호와 목록의 번호가 같다 */
export const Num = ({ n, on }: { n: number; on: boolean }) => <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white tabular-nums", on ? "bg-[var(--color-mark)]" : "bg-brand-500")}>{n}</span>;
/** 위 줄의 주 동작 하나 */
export const Lead = ({ className, ...rest }: ComponentProps<"button">) => <button type="button" {...rest} className={cn("press inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[7px] bg-brand-500 px-5 text-[15px] font-bold whitespace-nowrap text-white hover:bg-brand-600 disabled:opacity-45 disabled:hover:bg-brand-500", className)} />;
export const FREE = "미정";
export const SELECT = "h-11 rounded-btn border border-line bg-surface px-3 text-base";
