import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { cn } from "@/lib/utils/cn";

export const Title = ({ children }: { children: ReactNode }) => <h2 className="font-display text-base font-bold">{children}</h2>;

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
