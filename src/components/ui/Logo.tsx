import { cn } from "@/lib/utils/cn";

/** PROMO.AI 글자 로고 (기호 없이, 점만 주황 · 2026-10-20 사용자 결정) */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("whitespace-nowrap font-display font-bold tracking-tight", className)} aria-label="PROMO.AI">
      PROMO<span className="text-brand-500">.</span>AI
    </span>
  );
}
