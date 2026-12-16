import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SITE } from "@/config/site";
import { baseFromHeaders, ogFor } from "@/lib/og";
import { TypingTitle } from "@/components/landing/TypingTitle";
import { Cases, Faq, GUIDE_TITLE, ManagerCard, Plans, Rhythm } from "@/components/landing/alley/Care";
import { BlogScene, CardsScene, ReelsScene } from "@/components/landing/alley/Channels";
import { ConsultBar } from "@/components/landing/alley/ConsultBar";
import { Arrow, ConsultForm } from "@/components/landing/alley/ConsultForm";
import { Zoom } from "@/components/landing/alley/Look";
import { MonthPlan } from "@/components/landing/alley/MonthPlan";
import { Mug, PromoFace, PromoHand, PromoLedge, PromoWalk } from "@/components/landing/alley/Promo";
import { Scene, Stage } from "@/components/landing/alley/Scene";
import { Making, Records } from "@/components/landing/alley/Work";
import { Editable as E, SiteTextProvider } from "@/components/content/SiteText";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FunnelPing } from "@/components/funnel/FunnelPing";
import { getSessionUser } from "@/lib/auth/session";
import { getSiteContent } from "@/lib/content/store";
import { CARE_FROM, fmtMan } from "@/lib/credits/plans";
import { leadChannelOpen } from "@/lib/leads/leads";
import "@/components/landing/alley/alley.css";

/**
 * 서비스 소개 화면 ( / ) — 햇빛 드는 골목을 주황 캐릭터가 안내하는 이야기와 관리 서비스 안내 (DESIGN.md 8장).
 * 차례: 인사(가장 싼 패키지 값) → 이야기(홍보를 미루는 사장님 · 먼저 건네는 제안과 대답 · 시안 → 완성본 · 가게 창에 걸린 포스터)
 * → 제안부터 고친 시안까지 한 묶음 → 같은 소식의 블로그 글(전체 보기) · 인스타 카드뉴스(넘기기) · 릴스(재생) 예시 → 업종별 예시 포스터
 * → 다음 달 달력 · 한 달 리듬 · 게시 기록과 리포트 예시 → 요금제 → 사례(있을 때만) → 담당자(있을 때만) → 자주 묻는 질문 → 상담 신청서.
 * 머리줄은 다른 화면과 같은 SiteHeader. 누를 곳은 "상담 신청" 하나 (휴대폰은 아래 띠로도). 사진 = public/alley, 포스터 = 우리 엔진 결과물(지어낸 가게).
 * 가격 · 건수 · 안내 글은 lib/credits/plans.ts CARE_PACKAGES · lib/care/service.ts 한 곳. 제목은 <E k="…"> 로 관리자가 그 자리에서 고친다 (관리자는 ?home=1 로 들어옴).
 */

/** 공유 미리보기 카드: 카카오톡 등에 첫 화면 주소를 붙이면 제목·설명·그림(public/og.png) 카드가 뜬다 */
export async function generateMetadata(): Promise<Metadata> {
  const title = `${SITE.name} | ${SITE.tagline}`;
  return { title: { absolute: title }, description: SITE.description, ...ogFor({ title, description: SITE.description, base: baseFromHeaders(await headers()) }) };
}

const CAKE = { src: "/alley/cake.webp", alt: "밀담 베이커리 크리스마스 케이크 예약 포스터" };
/** 벽에 붙은 포스터. PC 는 앞의 셋, 휴대폰은 옆으로 넘기며 다섯 */
const WALL = [
  { src: "/alley/wall-fitness.webp", alt: "헬스장 새해 회원권 포스터", h: 963 },
  { src: "/alley/wall-gopchang.webp", alt: "음식점 소곱창전골 포스터", h: 909 },
  { src: "/alley/wall-facial.webp", alt: "에스테틱 수분 진정 페이셜 포스터", h: 963 },
  { src: "/alley/wall-donkatsu.webp", alt: "음식점 수제 등심 돈까스 포스터", h: 963 },
  { src: "/alley/wall-matcha.webp", alt: "카페 말차 티라미수 포스터", h: 909 },
];
/** 이야기 장면 제목 (안내 구역 제목은 Care.tsx GUIDE_TITLE) */
const TITLE = "font-display text-scene font-extrabold tracking-[-0.05em]";

/** 유리에 붙인 테이프 조각 */
function Tape({ className }: { className: string }) {
  return <span aria-hidden className={`absolute h-[3.4%] w-[19%] bg-[#d8c6a6]/95 ${className}`} />;
}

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
          {/* ① 인사: 휴대폰은 흰 바탕 글 아래 사진, 640 부터는 사진 위 하늘에 글. 창이 좁아질수록 사진도 같이 작아진다 */}
          <Scene className="flex max-[30rem]:min-h-[min(100svh-64px,700px)] flex-col bg-white sm:h-[calc(100svh-64px)] sm:max-h-[60vw] lg:min-h-[560px]">
            <div className="relative z-10 px-5 pb-7 pt-8 sm:absolute sm:left-[5.6vw] sm:top-[8%] sm:p-0">
              <h1 className="font-display text-hero font-black tracking-[-0.05em]">
                <TypingTitle k1="home5.hero.line1" def1="내 가게 맞춤 마케팅 비서" k2="home5.hero.line2" def2="프로모" line="min-h-[1.12em]" first="text-hero-lead" />
              </h1>
              <p className="mt-3 break-keep text-base sm:mt-2 sm:text-sm sm:font-semibold md:mt-3 md:text-base lg:text-lg">
                <E k="alley.sub" def={"홍보할 때가 되면 먼저 여쭤보고,\n인스타부터 포스터까지 대신 올려드릴게요."} />
              </p>
              <a href="#plans" className="press mt-4 inline-flex h-11 sm:mt-3 md:mt-4 items-center gap-2 rounded-full border-2 border-ink bg-white px-5 text-base font-bold text-ink hover:bg-subtle">
                월 {fmtMan(CARE_FROM)}부터
                <Arrow className="h-3.5 w-3.5 rotate-[135deg]" />
              </a>
            </div>
            <div className="relative min-h-[88vw] flex-1 min-[30rem]:max-sm:min-h-[384px] sm:static sm:min-h-0">
              <Stage ratio={16 / 9} x={0.97} y={0.5} src={["/alley/hero-1400.webp", 1400, "/alley/hero-2400.webp", 2400]}>
                <div className="al-greet absolute bottom-[4%] left-[49%] w-[32%] sm:left-[45%] sm:w-[33%]">
                  <PromoWalk dir={1} className="block w-full" />
                </div>
              </Stage>
            </div>
          </Scene>

          {/* ② 홍보를 미루는 사장님 */}
          <Scene className="bg-[#120d0a] text-white sm:h-[min(52vw,92vh)]">
            <h2 className={`relative z-10 px-5 pb-2 pt-14 sm:absolute sm:left-[5.6vw] sm:top-[12%] sm:p-0 ${TITLE}`}>
              <E k="alley.busy" def={"오늘도 바빠서\n홍보 못 하셨죠?"} />
            </h2>
            <div className="relative h-[98vw] min-[30rem]:h-[420px] sm:absolute sm:inset-0 sm:h-auto">
              <Stage ratio={4 / 3} x={0.76} y={0.62} src={["/alley/owner-1100.webp", 1100, "/alley/owner-2000.webp", 2000]}>
                <div aria-hidden className="absolute inset-y-0 left-0 hidden w-1/2 bg-gradient-to-r from-[#120d0a]/80 to-transparent sm:block" />
                <div className="absolute bottom-[36.4%] left-[23%] w-[26%]">
                  <PromoLedge className="block w-full" />
                </div>
              </Stage>
              <div aria-hidden className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#120d0a] to-transparent sm:hidden" />
            </div>
          </Scene>

          {/* ③ 먼저 건네는 제안 · 사장님 대답 */}
          <Scene className="bg-white pb-14 pt-16 sm:h-[54vw] sm:p-0">
            <h2 className={`relative px-5 sm:absolute sm:left-[40.5%] sm:top-[7vw] sm:p-0 ${TITLE}`}>
              <E k="alley.ask" def={"홍보, 혼자서\n힘드시죠?"} />
            </h2>
            <div className="relative mt-8 h-[72vw] min-[30rem]:h-[310px] sm:static sm:mt-0 sm:h-auto">
              <div className="al-side absolute -left-[12vw] top-0 w-[62vw] min-[30rem]:w-[290px] sm:-left-[5vw] sm:-top-[6vw] sm:w-[42vw]">
                <PromoFace className="block w-full" />
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- 미리 만든 사진 */}
              <img src="/alley/smile-1000.webp" alt="" width={1000} height={1000} loading="lazy" className="al-head absolute bottom-0 right-0 block h-auto w-[56vw] min-[30rem]:w-[280px] mix-blend-multiply [mask-image:linear-gradient(to_right,transparent,#000_14%)] sm:w-[41vw]" />
            </div>
            {/* 사장님 대답: 꼬리가 사장님 쪽을 향한 말풍선 (휴대폰은 위, PC 는 오른쪽) */}
            <div className="al-up relative ml-auto mr-5 mt-5 w-fit rounded-panel bg-[#eeedeb] px-6 py-4 [--d:500ms] sm:absolute sm:right-[41vw] sm:top-[33vw] sm:m-0 sm:px-[2.6vw] sm:py-[1.7vw]">
              <span aria-hidden className="absolute -top-2.5 right-12 h-7 w-7 rotate-45 bg-[#eeedeb] sm:-right-2.5 sm:top-[2.4vw]" />
              <p className="al-write relative whitespace-nowrap text-[40px] leading-none [-webkit-text-stroke:0.016em_currentColor] sm:text-[clamp(36px,4.2vw,76px)]" style={{ fontFamily: "NanumPen" }}>
                <E k="alley.reply" def={"네, 포스터\n만들어 주세요!"} />
              </p>
            </div>
          </Scene>

          {/* ④ 시안 → 완성본. 종이 · 손 자리는 em (PC 1em = 화면 폭 1%, 휴대폰은 조금 크게) */}
          <Scene className="bg-[#eeedeb] pt-14 sm:h-[62vw] sm:pt-0">
            <div className="relative z-10 px-5 sm:absolute sm:left-[5.6vw] sm:top-[3vw] sm:p-0">
              <h2 className={TITLE}>
                <E k="alley.draft" def={"시안 나왔는데,\n한번 보실래요?"} />
              </h2>
              <p className="mt-1 text-base font-semibold sm:mt-[0.4vw] sm:text-xs md:text-base lg:text-lg">
                <E k="alley.draft2" def="고르시면 담당자가 완성해 드려요" />
              </p>
            </div>
            <div className="relative -left-[13vw] mt-6 h-[62em] w-[100em] text-[1.2vw] min-[30rem]:left-0 min-[30rem]:text-[1vw] sm:absolute sm:top-[1.6vw] sm:mt-0">
              <PromoLedge hands={false} className="absolute left-[30.5em] top-[1.4em] block w-[34em]" />
              <div className="al-paper absolute left-[14em] top-[15.5em] w-[31em] -rotate-[5deg] shadow-object">
                {/* eslint-disable-next-line @next/next/no-img-element -- 미리 만든 그림 */}
                <img src="/alley/sketch-900.webp" alt="밀담 베이커리 포스터 시안" width={900} height={1200} loading="lazy" className="block h-auto w-full" />
              </div>
              <div className="al-paper absolute left-[46em] top-[13.5em] w-[33em] rotate-[3deg] border-[0.35em] border-white bg-white shadow-object [--d:180ms]">
                {/* eslint-disable-next-line @next/next/no-img-element -- 우리 엔진 결과물 */}
                <img src={CAKE.src} alt={CAKE.alt} width={960} height={1280} loading="lazy" className="block h-auto w-full" />
              </div>
              <PromoHand className="al-up absolute left-[35.9em] top-[12.6em] w-[6em] [--d:500ms]" />
              <PromoHand className="al-up absolute left-[53em] top-[12.4em] w-[6em] [--d:500ms]" />
              {/* eslint-disable-next-line @next/next/no-img-element -- 미리 만든 사진 */}
              <img src="/alley/hand.webp" alt="" width={900} height={600} loading="lazy" className="al-hand absolute left-[calc(113vw-32em)] top-[-2.4em] block h-auto w-[32em] min-[30rem]:left-[68em]" />
            </div>
          </Scene>

          {/* ⑤ 가게 창에 걸린 포스터 */}
          <Scene className="h-[104vw] min-[30rem]:h-[480px] bg-subtle sm:h-[min(58vw,94vh)]" label="가게 창에 붙은 포스터">
            <Stage ratio={4 / 3} x={0.6} y={0.42} src={["/alley/window-1100.webp", 1100, "/alley/window-2000.webp", 2000]}>
              <div className="al-stick absolute left-[41.2%] top-[24.4%] w-[21%] [--d:250ms]">
                <Zoom src={CAKE.src} alt={CAKE.alt} width={960} height={1280} />
                <Tape className="-left-[7%] top-[1%] -rotate-45" />
                <Tape className="-right-[7%] top-[1%] rotate-45" />
                <Tape className="-left-[7%] bottom-[1%] rotate-45" />
                <Tape className="-right-[7%] bottom-[1%] -rotate-45" />
              </div>
              <div className="absolute bottom-[37.6%] left-[67.5%] w-[23%]">
                <PromoLedge wave className="block w-full" />
              </div>
            </Stage>
          </Scene>

          {/* 제안 → 원본 → 첫 시안 → 사장님 요청 → 고친 시안 한 묶음 */}
          <Making title={<E k="alley.making" def={"사진 한 장이\n포스터가 되는 순서"} />} />

          {/* 같은 소식을 다른 채널로: 블로그 글 · 인스타 카드뉴스 · 릴스 (지어낸 가게의 예시) */}
          <BlogScene titleClass={TITLE} tag={<E k="alley.blogTag" def="블로그 글 예시" />} title={<E k="alley.blog" def={"블로그 글은\n제가 써 둘게요"} />} />
          <CardsScene titleClass={TITLE} tag={<E k="alley.cardsTag" def="인스타 카드뉴스 예시" />} title={<E k="alley.cards" def={"인스타에는\n카드뉴스로 올려요"} />} />
          <ReelsScene titleClass={TITLE} tag={<E k="alley.reelsTag" def="릴스 예시" />} title={<E k="alley.reels" def={"릴스 편집도\n맡겨 주세요"} />} />

          {/* 업종별 예시 포스터 (지어낸 가게라 "예시" 꼬리표) */}
          <Scene className="h-[190vw] max-h-[860px] bg-subtle min-[30rem]:h-[560px] sm:h-[min(46vw,92vh)] sm:max-h-none">
            <Stage ratio={2880 / 1280} x={0.62} y={1} src={["/alley/wall-1400.webp", 1400, "/alley/wall-2600.webp", 2600]} />
            <p className="absolute right-4 top-4 inline-flex h-7 items-center rounded-full bg-ink px-3 text-xs font-bold text-white sm:right-[3vw] sm:top-[3%]">예시 포스터</p>
            <h2 className={`absolute left-5 top-12 sm:left-[9vw] sm:top-[17%] ${TITLE}`}>
              <E k="alley.next" def={"어떤 가게든\n홍보 도와드릴게요"} />
            </h2>
            <ul className="absolute inset-x-0 top-[134px] flex snap-x snap-mandatory items-center gap-4 overflow-x-auto px-5 pb-6 pt-2 sm:p-0 [scrollbar-width:none] sm:inset-x-auto sm:right-[3vw] sm:top-[10%] sm:gap-[1.4vw] sm:overflow-visible">
              {WALL.map((p, i) => (
                <li key={p.src} className={`al-stick w-[58vw] max-w-[270px] shrink-0 min-[30rem]:w-[190px] snap-center sm:w-[18.5vw] sm:max-w-none ${["-rotate-2", "rotate-1", "rotate-2", "-rotate-1", "rotate-1"][i]} ${i > 2 ? "sm:hidden" : ""}`} style={{ ["--d" as string]: `${500 + i * 260}ms` }}>
                  <Zoom src={p.src} alt={p.alt} width={732} height={p.h} className="drop-shadow-[0_2px_3px_rgb(0_0_0/0.35)]" />
                </li>
              ))}
            </ul>
            <div className="al-enter pointer-events-none absolute bottom-[3%] left-[18%] w-[48vw] max-w-[230px] min-[30rem]:w-[170px] [--from:-1] sm:bottom-[4%] sm:left-[13vw] sm:w-[21vw] sm:max-w-none">
              <PromoWalk dir={1} className="block w-full" />
            </div>
          </Scene>

          {/* 진행 순서: 다음 달 달력 + 한 달 리듬 (같은 초록 바탕으로 이어짐) */}
          <Scene className="bg-[#17483a] pb-10 pt-14 text-white md:h-[49vw] md:p-0">
            <h2 className={`px-5 md:absolute md:left-[5.6vw] md:top-[7vw] md:p-0 ${TITLE}`}>
              <E k="alley.month" def={"다음 달 홍보도\n제가 먼저 챙길게요"} />
            </h2>
            <MonthPlan className="mx-5 mt-6 max-w-[460px] text-[min(3.1vw,14px)] md:absolute md:right-[8vw] md:top-[2.4vw] md:m-0 md:w-[45vw] md:text-[1.18vw]" />
          </Scene>
          <Rhythm />
          <Records />

          <Plans title={<E k="alley.plans" def="요금제" />} />

          <Cases title={<E k="alley.cases" def="실제 사례" />} />

          <ManagerCard title={<E k="alley.manager" def="담당자" />} />

          <Faq title={<E k="alley.faq" def="자주 묻는 질문" />} />

          {/* 상담 신청 */}
          <Scene id="consult" className="al-desk flex scroll-mt-16 flex-col-reverse bg-white md:flex-row md:items-end md:justify-between md:pl-[8vw] md:pt-[5vw]">
            <div className="px-5 pb-14 pt-10 md:w-[36vw] md:max-w-[560px] md:shrink-0 md:px-0 md:pb-[5vw] md:pt-0">
              <h2 className={`[&_span]:whitespace-nowrap ${GUIDE_TITLE}`}>
                <E k="alley.consult" def="상담 문의" />
              </h2>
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
