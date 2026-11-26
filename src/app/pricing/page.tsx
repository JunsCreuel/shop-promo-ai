import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { PlanTable } from "@/components/pricing/PlanTable";
import { FunnelPing } from "@/components/funnel/FunnelPing";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const metadata: Metadata = { title: "요금제" };

/** 요금제 ( /pricing ). 누구나 볼 수 있다. 결제는 아직 붙이지 않음 */
export default function PricingPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <FunnelPing step="pricing" />
      <SiteHeader />
      <main className="mx-auto max-w-[1120px] px-5 py-12 md:py-16">
        <PlanTable
          heading={
            <>
              <h1 className="text-2xl font-bold md:text-3xl">요금제</h1>
            </>
          }
        />
      </main>
      <SiteFooter />
    </div>
  );
}
