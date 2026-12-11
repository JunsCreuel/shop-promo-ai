import { cn } from "@/lib/utils/cn";

/** PROMO 글자 로고 (기호 없이, 끝 점만 주황 · 2026-10-26 사용자 결정으로 PROMO.AI → PROMO) */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn("whitespace-nowrap font-logo font-bold tracking-tight", className)}
      aria-label="PROMO"
    >
      PROMO<span className="text-brand-500">.</span>
    </span>
  );
}
