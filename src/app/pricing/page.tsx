import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { FunnelPing } from "@/components/funnel/FunnelPing";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { LeadForm } from "@/components/leads/LeadForm";
import { ButtonLink } from "@/components/ui";
import { getSessionUser } from "@/lib/auth/session";
import { LEAD_FROM, leadOpen } from "@/lib/leads/leads";
import { koDate } from "@/app/(legal)/_components/Legal";

export const metadata: Metadata = { title: "관리 서비스" };
export const dynamic = "force-dynamic";

const WORK = [
  ["매장 홍보물", "포스터 · 메뉴판 · 이벤트 안내"],
  ["인스타그램", "게시물 기획과 제작"],
  ["네이버 플레이스", "소식 · 사진 · 메뉴 정리"],
  ["월간 리포트", "이번 달 한 일과 반응"],
] as const;

const STEPS = ["상담", "가게 정보 · 사진 등록", "매달 홍보 제안 · 승인"] as const;

/** 관리 서비스 안내 + 상담 신청 ( /pricing ). 건당 · 구독 요금표(PlanTable)는 쓰지 않음 */
export default async function PricingPage() {
  const user = await getSessionUser().catch(() => null);
  return (
    <div className="min-h-screen bg-white text-ink">
      <FunnelPing step="pricing" />
      <SiteHeader />
      <main className="mx-auto max-w-[880px] space-y-14 px-5 py-12 md:py-16">
        <h1 className="text-2xl font-bold md:text-3xl">PROMO 관리 서비스</h1>

        <section className="space-y-4">
          <h2 className="text-xl font-bold">해 드리는 일</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {WORK.map(([title, sub]) => (
              <li key={title} className="rounded-card border border-line-soft p-5">
                <p className="text-lg font-bold">{title}</p>
                <p className="mt-1 text-base text-body">{sub}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold">진행 방식</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-3 rounded-card bg-subtle p-5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
                <span className="text-base font-semibold">{s}</span>
              </li>
            ))}
          </ol>
        </section>

        <section id="consult" className="space-y-4">
          <h2 className="text-xl font-bold">상담 신청</h2>
          <LeadForm open={leadOpen(new Date(), user?.role)} from={koDate(LEAD_FROM)} />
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
