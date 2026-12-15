import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CONSULT_HREF } from "@/config/site";
import { HQ_OPEN } from "@/lib/site/areas";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { FunnelPing } from "@/components/funnel/FunnelPing";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { LeadForm } from "@/components/leads/LeadForm";
import { ButtonLink } from "@/components/ui";
import { ServiceWork } from "@/components/landing/ServiceWork";
import { getSessionUser } from "@/lib/auth/session";
import { LEAD_FROM, leadOpen } from "@/lib/leads/leads";
import { koDate } from "@/app/(legal)/_components/Legal";
import { TitleBar } from "@/components/landing/TitleBar";

export const metadata: Metadata = { title: "관리 서비스" };
export const dynamic = "force-dynamic";

const STEPS = ["상담", "가게 정보 · 사진 등록", "매달 홍보 제안 · 승인"] as const;

/** 상담 신청은 첫 화면 맨 아래로 옮김 → 이 주소는 그리로 보낸다. 본사 갈래를 열면(HQ_OPEN) ?kind=brand 만 이 화면. 건당 · 구독 요금표(PlanTable)는 쓰지 않음 */
export default async function PricingPage({ searchParams }: PageProps<"/pricing">) {
  const { kind } = await searchParams;
  if (!(HQ_OPEN && kind === "brand")) redirect(CONSULT_HREF);
  const user = await getSessionUser().catch(() => null);
  return (
    <div className="min-h-screen bg-white text-ink">
      <FunnelPing step="pricing" />
      <SiteHeader />
      <main className="mx-auto max-w-[880px] space-y-14 px-5 py-12 md:py-16">
        <h1 className="break-keep font-display text-2xl font-extrabold leading-tight tracking-tight md:text-4xl">
          PROMO 관리 서비스
          <TitleBar />
        </h1>

        <section className="space-y-4">
          <h2 className="text-xl font-bold">해 드리는 일</h2>
          <ServiceWork />
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold">진행 방식</h2>
          <ol className="grid gap-2.5 sm:grid-cols-3 md:gap-4">
            {STEPS.map((s, i) => (
              <li key={s} className="rounded-card border border-line-soft p-4 md:p-6">
                <p className="text-sm font-bold tabular-nums text-muted">{String(i + 1).padStart(2, "0")}</p>
                <p className="mt-1 text-base font-bold md:text-lg">{s}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* 상담 신청서 — 제목이 곧 첫 질문 ("어떤 상담을 원하시나요?"), ?kind=brand 면 본사 갈래로 연다 */}
        <section id="consult" className="scroll-mt-20">
          <LeadForm open={leadOpen(new Date(), user?.role)} from={koDate(LEAD_FROM)} kind={HQ_OPEN && kind === "brand" ? "brand" : "shop"} />
        </section>

        <div className="border-t border-line-soft pt-8">
          <ButtonLink href="/create" variant="secondary">
            무료로 만들어 보기
          </ButtonLink>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
