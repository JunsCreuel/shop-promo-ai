import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SITE } from "@/config/site";
import { baseFromHeaders, ogFor } from "@/lib/og";
import { TypingTitle } from "@/components/landing/TypingTitle";
import { Cases, Faq, GUIDE_TITLE, ManagerCard, Plans, Rhythm } from "@/components/landing/alley/Care";
import { Showcase } from "@/components/landing/alley/Channels";
import { ConsultBar } from "@/components/landing/alley/ConsultBar";
import { ConsultForm } from "@/components/landing/alley/ConsultForm";
import { MonthPlan } from "@/components/landing/alley/MonthPlan";
import { Mug, PromoLedge, PromoWalk } from "@/components/landing/alley/Promo";
import { Scene, Stage } from "@/components/landing/alley/Scene";
import { Records, Revision } from "@/components/landing/alley/Work";
import { Editable as E, SiteTextProvider } from "@/components/content/SiteText";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FunnelPing } from "@/components/funnel/FunnelPing";
import { getSessionUser } from "@/lib/auth/session";
import { getSiteContent } from "@/lib/content/store";
import { CARE_JOBS } from "@/lib/care/service";
import { CARE_FROM, CARE_PACKAGES, fmtMan } from "@/lib/credits/plans";
import { leadChannelOpen } from "@/lib/leads/leads";
import "@/components/landing/alley/alley.css";

/**
 * 서비스 소개 화면 ( / ) — 매장 사장님이 프로모에 무엇을 맡길 수 있는지 보여 준다 (DESIGN.md 8장).
 * 차례: 인사 → 맡는 일(#service) → 업종별 제작 예시(#work) → 수정 과정(#process) → 운영 일정 → 요금제(#plans)
 * → 사례 · 담당자(자료가 있을 때만) → 자주 묻는 질문(#faq) → 상담 신청서(#consult).
 * 머리줄은 다른 화면과 같은 SiteHeader. 누를 곳은 상담 하나 (휴대폰은 아래 띠로도). 사진 = public/alley, 예시 가게는 모두 가상 매장.
 * 가격 · 건수 · 안내 글은 lib/credits/plans.ts CARE_PACKAGES · lib/care/service.ts 한 곳. 제목은 <E k="…"> 로 관리자가 그 자리에서 고친다 (관리자는 ?home=1 로 들어옴).
 */

/** 공유 미리보기 카드: 카카오톡 등에 첫 화면 주소를 붙이면 제목·설명·그림(public/og.png) 카드가 뜬다 */
export async function generateMetadata(): Promise<Metadata> {
  const title = `${SITE.name} | ${SITE.tagline}`;
  return { title: { absolute: title }, description: SITE.description, ...ogFor({ title, description: SITE.description, base: baseFromHeaders(await headers()) }) };
}

/** 릴스가 들어 있는 가장 낮은 요금제 */
const REELS_FROM = CARE_PACKAGES.find((p) => p.items.some((x) => x.startsWith("릴스")))?.name ?? "";
/** 사진 · 예시 구역 제목 (요금제 · 질문 · 상담 제목은 Care.tsx GUIDE_TITLE) */
const TITLE = "font-display text-scene font-extrabold tracking-[-0.05em]";

export default async function Home({ searchParams }: PageProps<"/">) {
  const [content, user, { home }] = await Promise.all([getSiteContent(), getSessionUser(), searchParams]);
  const admin = user?.role === "manager";
  if (admin && home !== "1") redirect("/create");
  return (
    <SiteTextProvider texts={content.texts} lists={content.lists} admin={admin}>
      <div className="bg-white text-ink">
        <FunnelPing step="landing" />
        <SiteHeader signedIn={Boolean(user)} admin={admin} onHome />

        <main>
          {/* 사진 무대의 높이는 모두 화면 폭에 비례한다 (창 높이나 고정 높이로 사진만 멈추지 않게) */}
          {/* 인사: 휴대폰은 글 아래 사진, 640 부터는 사진 위 하늘에 글 */}
          <Scene className="flex flex-col bg-white sm:aspect-video">
            <div className="relative z-10 px-5 pb-7 pt-9 sm:absolute sm:left-[5.6vw] sm:top-[9%] sm:p-0">
              <h1 className="font-display text-hero font-black tracking-[-0.05em]">
                <TypingTitle k1="home5.hero.line1" def1="우리 가게에도" k2="home5.hero.line2" def2="홍보 담당자가 생깁니다" line="min-h-[1.18em]" />
              </h1>
              <p className="mt-3 break-keep text-base sm:mt-[1vw] sm:text-[clamp(14px,1.45vw,26px)] sm:font-semibold">
                <E k="alley.sub" def={"매달 홍보할 내용을 먼저 제안하고,\n포스터 인쇄·배송부터 SNS 게시까지 맡습니다."} />
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 sm:mt-[1.8vw]">
                <a href="#consult" className="press inline-flex h-12 items-center rounded-full bg-leaf px-6 text-base font-bold text-white hover:brightness-90">
                  우리 매장 상담하기
                </a>
                <a href="#work" className="inline-flex h-12 items-center text-base font-bold underline underline-offset-4">
                  제작 예시 보기
                </a>
              </div>
            </div>
            <div className="relative h-[88vw] shrink-0 sm:static sm:h-auto sm:shrink">
              <Stage ratio={16 / 9} x={0.97} y={0.5} src={["/alley/hero-1400.webp", 1400, "/alley/hero-2400.webp", 2400]}>
                <div className="al-greet absolute bottom-[4%] left-[49%] w-[32%] sm:left-[45%] sm:w-[33%]">
                  <PromoWalk dir={1} className="block w-full" />
                </div>
              </Stage>
            </div>
          </Scene>

          {/* 서비스 소개: 일하는 사장님 + 매달 맡는 일 넷 */}
          <Scene id="service" className="scroll-mt-16 bg-[#120d0a] text-white">
            <div className="relative sm:h-[44vw]">
              <h2 className={`relative z-10 px-5 pb-2 pt-14 sm:absolute sm:left-[5.6vw] sm:top-[16%] sm:p-0 ${TITLE}`}>
                <E k="alley.service" def={"신메뉴를 준비하는 동안\n홍보는 누가 챙기나요?"} />
              </h2>
              <div className="relative h-[84vw] sm:absolute sm:inset-0 sm:h-auto">
                <Stage ratio={4 / 3} x={0.76} y={0.52} src={["/alley/owner-1100.webp", 1100, "/alley/owner-2000.webp", 2000]}>
                  <div aria-hidden className="absolute inset-y-0 left-0 hidden w-3/5 bg-gradient-to-r from-[#120d0a]/90 to-transparent sm:block" />
                  <div className="absolute bottom-[36.4%] left-[23%] w-[26%]">
                    <PromoLedge className="block w-full" />
                  </div>
                </Stage>
                <div aria-hidden className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#120d0a] to-transparent sm:hidden" />
                <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-[#120d0a] to-transparent" />
              </div>
            </div>
            <ul className="px-5 pb-16 pt-6 md:grid md:grid-cols-4 md:gap-[1.6vw] md:px-[5.6vw] md:pb-[6vw] md:pt-[2vw]">
              {CARE_JOBS.map((j) => (
                <li key={j.name} className="border-t border-white/30 py-4 md:border-t-2 md:border-white md:py-[1.2vw]">
                  <h3 className="text-lg font-bold">{j.name}</h3>
                  <p className="mt-1 break-keep text-base text-white/85">{j.what}</p>
                </li>
              ))}
            </ul>
          </Scene>

          <Showcase titleClass={TITLE} title={<E k="alley.work" def="제작 예시" />} reelsFrom={REELS_FROM} />

          <Revision titleClass={TITLE} title={<E k="alley.process" def={"수정할 곳은 평소처럼\n메시지로 알려 주세요"} />} />

          {/* 운영 일정: 다음 달 달력 + 한 달 진행 순서 (같은 초록 바탕으로 이어짐) */}
          <Scene className="bg-leaf pb-10 pt-16 text-white md:h-[48vw] md:p-0">
            <h2 className={`px-5 md:absolute md:left-[5.6vw] md:top-[7vw] md:p-0 ${TITLE}`}>
              <E k="alley.month" def={"다음 달 홍보는\n이번 달 25일부터\n준비합니다"} />
            </h2>
            <MonthPlan className="mx-5 mt-6 max-w-[460px] text-[min(3.1vw,14px)] md:absolute md:right-[5.6vw] md:top-[2.4vw] md:m-0 md:w-[45vw] md:text-[1.06vw]" />
          </Scene>
          <Rhythm />
          <Records />

          <Plans title={<E k="alley.plans" def={"매장에 맞는 홍보 범위를 선택하세요"} />} />

          <Cases title={<E k="alley.cases" def="실제 사례" />} />

          <ManagerCard title={<E k="alley.manager" def="담당자" />} />

          <Faq title={<E k="alley.faq" def="자주 묻는 질문" />} />

          {/* 상담 신청 */}
          <Scene id="consult" className="al-desk flex scroll-mt-16 flex-col-reverse bg-white md:flex-row md:items-end md:justify-between md:pl-[8vw] md:pt-[5vw]">
            <div className="px-5 pb-14 pt-10 md:w-[36vw] md:max-w-[560px] md:shrink-0 md:px-0 md:pb-[5vw] md:pt-0">
              <h2 className={GUIDE_TITLE}>
                <E k="alley.consult" def={"우리 가게의 다음 홍보는\n무엇부터 시작할까요?"} />
              </h2>
              <p className="mt-4 break-keep text-base text-body">
                <E k="alley.consult2" def="가게 이름과 연락처, 업종을 남겨 주세요. 담당자가 매장 상황을 듣고 필요한 홍보 범위를 제안합니다." />
              </p>
              <ConsultForm channels={leadChannelOpen(new Date(), user?.role)} />
            </div>
            <div className="pt-14 md:w-[50vw] md:pt-0">
              <div className="relative ml-[4vw] w-[84vw] max-w-[320px] md:ml-0 md:w-[42vw] md:max-w-none">
                <PromoLedge className="block w-full" />
                <Mug className="absolute -bottom-[2%] right-[2%] w-[15%]" />
              </div>
              <div aria-hidden className="h-6 border-t-2 border-line bg-subtle md:h-[2.4vw]" />
            </div>
          </Scene>
        </main>

        <SiteFooter />
        <ConsultBar label="상담 신청" note={`월 ${fmtMan(CARE_FROM)}부터`} />
      </div>
    </SiteTextProvider>
  );
}
