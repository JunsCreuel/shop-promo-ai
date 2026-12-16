import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils/cn";

export const Title = ({ children }: { children: ReactNode }) => <h2 className="font-display text-base font-bold">{children}</h2>;
export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
/** 프레임까지 보이게 0.01초 */
export const fine = (t: number) => `${Math.floor(t / 60)}:${(Math.floor(t * 100 + 1e-6) / 100 - Math.floor(t / 60) * 60).toFixed(2).padStart(5, "0")}`;
export const day = (iso: string) => new Date(iso).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

/** 얼마 전인지. 이틀이 넘으면 날짜 */
export function ago(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime();
  const m = Math.floor((now - t) / 60_000);
  if (!(m >= 1)) return "방금 전";
  if (m < 60) return `${m}분 전`;
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days === 0) return `${Math.floor(m / 60)}시간 전`;
  return days === 1 ? "어제" : new Date(t).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

/** 여러 개를 켜고 끄는 칩 */
export function Chips<K extends string>({ label, options, on, onToggle }: { label: string; options: Record<K, string>; on: readonly K[]; onToggle: (k: K) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {(Object.keys(options) as K[]).map((k) => (
        <button key={k} type="button" aria-pressed={on.includes(k)} onClick={() => onToggle(k)} className={cn("press h-9 rounded-full border px-3 text-sm font-semibold", on.includes(k) ? "border-brand-500 bg-brand-50" : "border-line text-body hover:bg-subtle")}>
          {options[k]}
        </button>
      ))}
    </div>
  );
}
export const toggled = <K,>(all: readonly K[], k: K): K[] => (all.includes(k) ? all.filter((x) => x !== k) : [...all, k]);

export function Slide({ label, value, min = 0, max = 1, step = 0.01, show, disabled, onChange }: { label: string; value: number; min?: number; max?: number; step?: number; show?: string; disabled?: boolean; onChange: (v: number) => void }) {
  return (
    <FormField label={label} aside={show}>
      <input aria-label={label} aria-valuetext={show} disabled={disabled} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-8 w-full accent-ink disabled:opacity-40" />
    </FormField>
  );
}

export const TextButton = ({ onClick, children, disabled, danger }: { onClick: () => void; children: ReactNode; disabled?: boolean; danger?: boolean }) => (
  <Button variant="ghost" size="sm" className={cn("shrink-0 whitespace-nowrap", danger && "text-danger!")} disabled={disabled} onClick={onClick}>
    {children}
  </Button>
);

/** 작업 화면의 구역 제목 (20px) */
export const Heading = ({ children, count, aside }: { children: ReactNode; count?: number; aside?: ReactNode }) => (
  <div className="flex min-h-10 items-center gap-2">
    <h2 className="font-display text-xl font-bold whitespace-nowrap">
      {children}
      {count !== undefined && <span className="ml-2 text-base font-normal text-muted tabular-nums">{count}</span>}
    </h2>
    {aside && <div className="ml-auto flex items-center">{aside}</div>}
  </div>
);

type LineProps = { label: string; value: string; placeholder?: string; maxLength: number; on?: boolean; onChange: (v: string) => void; onFocus?: () => void };
/** 밑줄 한 줄 입력 (연필을 눌러도 입력칸으로) */
export function LineInput({ label, value, placeholder, maxLength, on, onChange, onFocus }: LineProps) {
  return (
    <label className={cn("flex items-center gap-2 border-b-2 focus-within:border-brand-500", on ? "border-body" : "border-line")}>
      <input aria-label={label} value={value} placeholder={placeholder} maxLength={maxLength} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} className="h-11 min-w-0 flex-1 bg-transparent text-base placeholder:text-muted/70 outline-none!" />
      <Icon name="edit" className="hidden h-4 w-4 text-muted @min-[1200px]:block" />
    </label>
  );
}

/** 눌러서 다른 화면을 여는 한 줄 */
export function LinkRow({ icon, label, state, warn, add, onClick, disabled }: { icon: ReactNode; label: string; state?: string; warn?: boolean; add?: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} className="press flex min-h-14 w-full items-center gap-3 border-t border-line-soft text-left text-base disabled:text-muted">
      {icon}
      <span className="shrink-0 font-bold">{label}</span>
      {state && <span className={cn("min-w-0 truncate text-sm", warn ? "text-danger" : "text-muted")}>{state}</span>}
      <Icon name={add ? "plus" : "chevronRight"} className="ml-auto" />
    </button>
  );
}
