import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { cn } from "@/lib/utils/cn";
import type { Saved } from "./useProject";

export const Title = ({ children }: { children: ReactNode }) => <h2 className="font-display text-base font-bold">{children}</h2>;
export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
export const day = (iso: string) => new Date(iso).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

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

export function Slide({ label, value, min = 0, max = 1, step = 0.01, show, onChange }: { label: string; value: number; min?: number; max?: number; step?: number; show?: string; onChange: (v: number) => void }) {
  return (
    <FormField label={label} aside={show}>
      <input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-8 w-full accent-ink" />
    </FormField>
  );
}

export const TextButton = ({ onClick, children, disabled }: { onClick: () => void; children: ReactNode; disabled?: boolean }) => (
  <Button variant="ghost" size="sm" className="shrink-0 whitespace-nowrap" disabled={disabled} onClick={onClick}>
    {children}
  </Button>
);

/** 오른쪽 칸의 갈래 */
export function Tabs<K extends string>({ label, tabs, now, onPick }: { label: string; tabs: Partial<Record<K, string>>; now: K; onPick: (k: K) => void }) {
  return (
    <div role="tablist" aria-label={label} className="flex shrink-0 border-b border-line-soft px-2">
      {(Object.keys(tabs) as K[]).map((k) => (
        <button key={k} type="button" role="tab" aria-selected={k === now} onClick={() => onPick(k)} className={cn("press h-11 flex-1 border-b-2 px-1 text-sm font-semibold whitespace-nowrap", k === now ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink")}>
          {tabs[k]}
        </button>
      ))}
    </div>
  );
}

const SAVED = { saved: "저장됨", saving: "저장 중", failed: "저장하지 못했어요" } as const;
export function SaveState({ saved, onRetry }: { saved: Saved; onRetry: () => void }) {
  return (
    <span role="status" className={cn("flex shrink-0 items-center gap-1 text-sm whitespace-nowrap", saved === "failed" ? "text-danger" : "w-14 text-muted")}>
      {SAVED[saved]}
      {saved === "failed" && <TextButton onClick={onRetry}>다시 저장</TextButton>}
    </span>
  );
}
