import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF } from "@/config/site";
import { PlanTable } from "@/components/pricing/PlanTable";
import { ANNUAL_DISCOUNT } from "@/lib/credits/plans";
import { FunnelPing } from "@/components/funnel/FunnelPing";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const metadata: Metadata = { title: "요금제" };

/** 요금제 ( /pricing ). 누구나 볼 수 있다. 결제는 아직 붙이지 않음 */
export default function PricingPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <FunnelPing step="pricing" />
      <header className="border-b border-line-soft">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href={HOME_HREF} className="whitespace-nowrap font-display text-lg font-bold" aria-label="PROMO 첫 화면">
            <Logo />
          </Link>
          <Link href="/create" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
            홍보물 만들기
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1120px] px-5 py-12 md:py-16">
        <PlanTable
          heading={
            <>
              <h1 className="text-2xl font-bold md:text-3xl">요금제</h1>
              <p className="mt-3 text-base text-body">연간 결제 시 {Math.round(ANNUAL_DISCOUNT * 100)}% 할인</p>
            </>
          }
        />
      </main>
      <SiteFooter />
    </div>
  );
}
