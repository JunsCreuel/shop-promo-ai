import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SITE } from "@/config/site";
import { baseFromHeaders, ogFor } from "@/lib/og";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HeroInput } from "@/components/landing/HeroInput";
import { SituationGallery } from "@/components/landing/SituationGallery";
import { HeroScene } from "@/components/landing/story/HeroScene";
import { BeforeAfter } from "@/components/landing/BeforeAfter";
import { TextCheck } from "@/components/landing/TextCheck";
import { ServiceWork } from "@/components/landing/ServiceWork";
import { ButtonLink } from "@/components/ui";
import { Editable as E, SiteTextProvider } from "@/components/content/SiteText";
import { getSessionUser } from "@/lib/auth/session";
import { getSiteContent } from "@/lib/content/store";
import { findArticle, type HelpArticle } from "@/lib/help/faq";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FunnelPing } from "@/components/funnel/FunnelPing";
import { getGenerated } from "@/lib/stats/generated";

/**
 * 서비스 소개 화면 ( / ). 2026-11-17 처음 만듦(Trek 밝게) → 2026-11-26 P-012 묶음 4 로 다시 짬:
 * 대표 승인 "홈 6구역" + 대표 결정 "아임웹식 가운데 첫 화면"(원리만, docs/design/ux-review-2026-11-26/imweb.md).
 *
 * 구성 (구역 제목은 한두 줄 · 32/48 · 800, 설명 문장 없음 — 문구는 대표가 고름. 2026-11-27 카피·디자인 기준집 docs/design/copy-standard.md 적용, P-014)
 * 머리줄 SiteHeader (요금제·자주 묻는 질문 화면과 같은 하나)
 * ① 첫 화면: 가운데 큰 제목 → 큰 입력 상자 → 결과물 줄 (휴대폰 한 장씩 넘기기, PC 가운데 크게).
 *    예전 꼬리표 셋(무료 체험 1건 · 글자 검사 · 8,900원부터)은 기준집 4장대로 뺌: 검사 범위는 ④ 제목, 가격은 ⑤ 요금제, 무료 조건은 대표가 문구를 고르면 버튼 곁에
 * ② 전후 한 쌍 (제목 없음 — 기준집: "저렴하게 홍보물을" 삭제, 가게명·예약 마감일·가격이 붙은 시연을 바로): 적은 글 → 포스터 4초 시연 (홈에서 허락한 움직임 하나)
 * ③ 업종 예시 "업종별 홍보물 예시": 업종 탭 → 상황 포스터
 * ④ 정확성 "입력한 가격과 날짜를 / 시안과 대조해요" (글 AI 가 그림 속 글자를 읽어 적은 글과 대조): 적은 숫자 줄마다 체크 + 그 포스터
 * ⑤ 관리 서비스 (2026-12-09 사업 방향: 건당 요금표 대신 관리 서비스 · 상담 신청, lib/site/areas.ts) · ⑥ 자주 묻는 질문 3 + 마지막 ink 면 · 공용 푸터
 * 회색(subtle)은 결과물 무대(②③④)에만. 예전 큰 한 문장(낱말 하나씩 진해짐)·회전목마·기울이기는 장식 움직임이라 뺌.
 * 사장님 후기·사용자 수 같은 숫자는 실제로 모이기 전 넣지 않는다. 글자는 <E k="…"> 로 관리자가 그 자리에서 고친다.
 */


/** 공유 미리보기 카드 (P-001): 카카오톡 등에 첫 화면 주소를 붙이면 제목·설명·그림(public/og.png) 카드가 뜬다. 그림 주소는 요청 주소로 만든다 */
export async function generateMetadata(): Promise<Metadata> {
  const title = `${SITE.name} | ${SITE.tagline}`;
  return { title: { absolute: title }, description: SITE.description, ...ogFor({ title, description: SITE.description, base: baseFromHeaders(await headers()) }) };
}

/** 누적 숫자 표기: 100 넘으면 아래 자리를 버리고 "+" (812 → 800+, 1,234 → 1,200+, 12,345 → 12,000+) */
function countLabel(n: number): string {
  if (n < 100) return String(n);
  const step = n < 1000 ? 100 : n < 10000 ? 100 : 1000;
  return `${(Math.floor(n / step) * step).toLocaleString("ko-KR")}+`;
}

const SECTION = "mx-auto max-w-[1120px] px-5 py-16 md:py-24";
const SECTION_TITLE = "whitespace-pre-line font-display text-2xl font-extrabold leading-tight tracking-tight md:text-3xl";
/** 첫 화면 질문 3 (만들기 · 무료 체험 · 인쇄). 나머지는 "전체 보기" → /help */
const HOME_FAQ = ["how-to-make", "free-trial", "print-shop"].map(findArticle).filter((a): a is HelpArticle => Boolean(a));

export default async function Home({ searchParams }: PageProps<"/">) {
  const [content, user, { home }, generated] = await Promise.all([getSiteContent(), getSessionUser(), searchParams, getGenerated()]);
  // 로그인했으면 첫 화면 대신 작업 화면으로 (관리자는 ?home=1 로 첫 화면 글자를 고치러 들어온다)
  if (user && home !== "1") redirect("/create");
  return (
    <SiteTextProvider texts={content.texts} lists={content.lists} admin={user?.role === "manager"}>
      <div className="bg-white text-ink">
        <FunnelPing step="landing" />
        {/* 1. 머리줄 — 요금제·자주 묻는 질문과 같은 하나 (P-012, 예전 = 떠 있는 알약 + 흐림). 주황 주 버튼은 입력창 하나 */}
        <SiteHeader signedIn={Boolean(user)} admin={user?.role === "manager"} onHome />

        <main>
          {/* ① 첫 화면 (아임웹식 가운데, 2026-11-26 대표): 큰 제목 → 큰 입력 상자 → 아래 결과물 줄 (HeroScene) */}
          <HeroScene>
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">
              <span className="block">
                <E k="home2.hero.line1" def="적은 그대로," />
              </span>
              <span className="block text-brand-500">
                <E k="home2.hero.line2" def="걸 수 있게." />
              </span>
            </h1>
            <HeroInput tone="light" className="mx-auto mt-10" />
            {/* 누적 생성 횟수 (2026-12-02 대표 "누적 생성횟수 사이트 첫면에 크게, 테스트로 생성한 것도 합치자") — 실제로 만든 그림 장수만, 읽기 실패면 숨김 */}
            {generated && generated.total > 0 && (
              // 필모라 첫 화면처럼 큰 숫자 + "+" 위, 짧은 이름 아래 (대표 "저 사이트처럼 누적 얼마 이렇게")
              <p className="mt-10">
                <span className="block font-display text-4xl font-extrabold tabular-nums tracking-tight text-ink md:text-5xl">{countLabel(generated.total)}</span>
                <span className="mt-1 block text-sm font-semibold text-muted">
                  <E k="home2.hero.countName" def="누적 생성" />
                </span>
              </p>
            )}
          </HeroScene>

          {/* ② 전후 한 쌍: 적은 글 → 포스터 (홈에서 허락한 움직임 하나, 4초 되풀이). 제목 없이 시연부터 (기준집 3장, 2026-11-27) */}
          <section className={SECTION} aria-label="적은 글로 만든 포스터">
            <BeforeAfter />
          </section>

          {/* ③ 업종 예시: 업종 탭 → 상황 포스터 (휴대폰 한 장씩 넘기기, PC 3칸) */}
          <section className={SECTION}>
            <h2 className={SECTION_TITLE}>
              {/* 2026-11-27 카피·디자인 기준집 (예전 "손쉽고 간편한 홍보물 제작" = 뜻 중복). 새 키 — 예전 키에 관리자가 고친 글이 남아 있어도 새 글이 보이게 */}
              <E k="situations.title3" def="업종별 홍보물 예시" />
            </h2>
            <SituationGallery />
          </section>

          {/* ④ 정확성: 적은 숫자·날짜·전화번호가 그대로 (글자 검사를 통과한 그림만 드림) */}
          <section className={SECTION}>
            <h2 className={SECTION_TITLE}>
              {/* 2026-11-27 기준집 (예전 "글자 하나까지 확인해요" = 넘치는 약속, 숫자 없는 엉터리 줄은 못 잡음). 새 키 */}
              <E k="home3.check.title2" def={"입력한 가격과 날짜를\n시안과 대조해요"} />
            </h2>
            <TextCheck className="mt-8 md:mt-12" />
          </section>

          {/* ⑤ 관리 서비스 + 상담 신청 (예전 요금제 표 자리) */}
          <section id="service" className={`${SECTION} scroll-mt-20`}>
            <h2 className={SECTION_TITLE}>
              <E k="service.title" def="PROMO 관리 서비스" />
            </h2>
            <ServiceWork className="mt-8 md:mt-12" />
            <ButtonLink href="/pricing#consult" className="mt-8">
              <E k="service.button" def="상담 신청" />
            </ButtonLink>
          </section>

          {/* ⑥ 자주 묻는 질문 3 (크몽 고객센터 형식, 답변은 /help/질문) + 마지막 ink 면 */}
          <section id="faq" className="scroll-mt-20">
            <div className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
              <div className="flex items-end justify-between gap-4">
                <h2 className={SECTION_TITLE}>
                  <E k="faq.title2" def="자주 묻는 질문" />
                </h2>
                <Link href="/help" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
                  전체 보기 ›
                </Link>
              </div>
              {/* 질문 3개만 (P-012 홈 6구역 "질문 3"). 예전 HelpGrid limit 3 은 분류마다 3개씩이라 9개였음 */}
              <ul className="mt-8 divide-y divide-line-soft border-y border-line-soft md:mt-10">
                {HOME_FAQ.map((a) => (
                  <li key={a.slug}>
                    <Link href={`/help/${a.slug}`} className="flex min-h-16 items-center justify-between gap-4 py-4 text-base font-semibold text-ink hover:text-body md:text-lg">
                      <span className="break-keep">{a.q}</span>
                      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted" aria-hidden>
                        <path d="M8 5l5 5-5 5" />
                      </svg>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* 마지막 안내: ink 면 + 주황 주 버튼 (P-012, 예전 = 주황 면 + 흰 버튼) */}
          <section className="mx-auto max-w-[1120px] px-5 pb-16 md:pb-24">
            <div className="flex flex-col items-start gap-8 rounded-panel bg-ink p-8 text-white md:flex-row md:items-center md:justify-between md:p-12">
              <h2 className="font-display text-xl font-bold leading-snug md:text-2xl">
                <E k="cta.title" def={"가격이 바뀐 날,\n홍보물도 그날 바꾸세요"} />
              </h2>
              <Link href="/create" className="press inline-flex h-12 shrink-0 items-center rounded-btn bg-brand-700 px-6 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900">
                <E k="cta.button" def="무료로 만들어 보기" />
              </Link>
            </div>
          </section>
        </main>

        <SiteFooter />
      </div>
    </SiteTextProvider>
  );
}
