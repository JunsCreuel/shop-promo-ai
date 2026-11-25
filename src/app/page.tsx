import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF, SITE } from "@/config/site";
import { baseFromHeaders, ogFor } from "@/lib/og";
import { MobileMenu } from "@/components/landing/MobileMenu";
import { HeroInput } from "@/components/landing/HeroInput";
import { SituationGallery } from "@/components/landing/SituationGallery";
import { HeroScene } from "@/components/landing/story/HeroScene";
import { RevealWords } from "@/components/landing/story/RevealWords";
import { PlanTable } from "@/components/pricing/PlanTable";
import { Editable as E, SiteTextProvider } from "@/components/content/SiteText";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { getSessionUser } from "@/lib/auth/session";
import { getSiteContent } from "@/lib/content/store";
import { HelpGrid } from "@/components/help/HelpGrid";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { FunnelPing } from "@/components/funnel/FunnelPing";

/**
 * 서비스 소개 화면 ( / ). 2026-11-17 새로 만듦 — 사용자 지시 "Trek 버전을 좀 밝게", 기법 출처 docs/design/landing-references.md.
 * 색이 아니라 기법을 가져왔다: 결과물을 종이 물건처럼 3D 로 띄운 첫 화면 + 맥락 쪽지, 같은 가게가 끝까지 따라가는 챕터,
 * 페이지 안 체험(01 적기), 큰 두 줄 제목(둘째 줄만 주황). 디자인 규칙: DESIGN.md (6장 "첫 화면 히어로").
 *
 * 구성
 * 1. 떠 있는 알약 메뉴
 * 2. 첫 화면 — 왼쪽 제목·설명·입력창만 (알약 머리글·점 세 개 특징은 2026-11-17 사용자 지시로 없앰), 오른쪽 결과물 3장. 뒤에 앞 결과물을 흐리게 깔아 밝게 녹임
 * 3. 큰 한 문장
 * 4. 상황별 예시 (업종 탭 → 상황 포스터). 예전 "히어로 바로 아래 흐르는 예시 띠"는 캠펭과 자리·모양이 같아 2026-11-20 사용자 지적으로 뺌
 *    (띠 부품 ShowcaseStrip · 관리자 /admin/showcase 는 그대로 둠)
 * (챕터 01 적기 · 02 고르기 · 03 고치고 뽑기는 2026-11-17 사용자 지시로 뺌)
 * 6. 요금제 · 7. 자주 묻는 질문(크몽 고객센터 형식, 답변은 /help) · 8. 마지막 안내 · 공용 푸터(SiteFooter)
 *
 * 움직임: 결과물 회전목마·마우스 기울이기(HeroScene), 낱말 하나씩(RevealWords).
 * 화면 밖에서는 멈추고 움직임 줄이기 설정이면 마지막 장면으로 멈춘다. 글자는 <E k="…"> 로 관리자가 그 자리에서 고친다.
 */


/** 공유 미리보기 카드 (P-001): 카카오톡 등에 첫 화면 주소를 붙이면 제목·설명·그림(public/og.png) 카드가 뜬다. 그림 주소는 요청 주소로 만든다 */
export async function generateMetadata(): Promise<Metadata> {
  const title = `${SITE.name} | ${SITE.tagline}`;
  return { title: { absolute: title }, description: SITE.description, ...ogFor({ title, description: SITE.description, base: baseFromHeaders(await headers()) }) };
}

// 큰 한 문장 (2026-11-20 사용자 지시로 바꿈, 예전 = 스타터 꾸러미에서 만든 "한 달에 카드뉴스 한 세트, 홍보물 디자인 여덟 개.")
const STATEMENT = "콘텐츠는 매달 새롭게, 디자인은 더 가볍게.".split(" ");

export default async function Home({ searchParams }: PageProps<"/">) {
  const [content, user, { home, from }] = await Promise.all([getSiteContent(), getSessionUser(), searchParams]);
  // 로그인했으면 첫 화면 대신 작업 화면으로 (관리자는 ?home=1 로 첫 화면 글자를 고치러 들어온다)
  if (user && home !== "1") redirect("/create");
  return (
    <SiteTextProvider texts={content.texts} lists={content.lists} admin={user?.role === "manager"}>
      <div className="bg-white text-ink">
        <FunnelPing step="landing" />
        {/* 무료 결과물 QR 로 온 사람 (2026-11-25) */}
        {from === "qr" && <FunnelPing step="qr" />}
        {/* 1. 떠 있는 알약 메뉴 */}
        <header className="sticky top-0 z-30 px-4 pt-3">
          <div className="relative mx-auto flex h-16 max-w-[1120px] items-center justify-between rounded-full border border-line-soft bg-white/85 pl-6 pr-2 shadow-float backdrop-blur">
            <Link href={HOME_HREF} className="whitespace-nowrap text-lg" aria-label="PROMO 첫 화면">
              <Logo />
            </Link>
            <nav className="hidden items-center gap-8 text-base text-body md:flex">
              <a href="#plans" className="hover:text-ink">
                요금제
              </a>
              <a href="#faq" className="hover:text-ink">
                자주 묻는 질문
              </a>
            </nav>
            <div className="flex items-center gap-1">
              {user ? (
                <>
                  {/* 휴대폰에서는 메뉴 안에 (cn 이 클래스를 합치지 않아 hidden 이 안 먹고 "로그 / 아웃" 두 줄로 보이던 것, 2026-11-20) */}
                  <span className="hidden sm:inline-flex">
                    <LogoutButton className="h-11 whitespace-nowrap px-3" />
                  </span>
                  <Link href="/create" className="press inline-flex h-11 items-center whitespace-nowrap rounded-full bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
                    홍보물 만들기
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/login" className="press hidden h-11 items-center whitespace-nowrap rounded-full px-4 text-sm text-body hover:bg-subtle active:bg-line-soft sm:inline-flex">
                    로그인
                  </Link>
                  <Link href="/login" className="press inline-flex h-11 items-center whitespace-nowrap rounded-full bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
                    시작하기
                  </Link>
                </>
              )}
              <MobileMenu signedIn={Boolean(user)} admin={user?.role === "manager"} />
            </div>
          </div>
        </header>

        <main>
          {/* 2. 첫 화면: 결과물 회전목마 + 뒤 배경 + 맥락 쪽지 (HeroScene), 왼쪽 글은 여기서 그려 넘긴다 */}
          <HeroScene>
                <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">
                  <span className="block">
                    <E k="home2.hero.line1" def="적은 그대로," />
                  </span>
                  <span className="block text-brand-500">
                    <E k="home2.hero.line2" def="걸 수 있게." />
                  </span>
                </h1>
                <p className="mt-6 max-w-[480px] break-keep text-base text-body md:text-lg">
                  <E k="home2.hero.sub" def={SITE.description} />
                </p>
                <HeroInput tone="light" className="mt-8" />
          </HeroScene>

          {/* 3. 큰 한 문장: 스크롤에 맞춰 낱말 하나씩 진해짐 */}
          <section className="mx-auto max-w-[920px] px-5 py-24 text-center md:py-32">
            <RevealWords words={STATEMENT} className="font-display text-2xl font-bold leading-snug md:text-3xl" />
          </section>

          {/* 4. 상황별 예시: 업종 탭 → 그 업종의 상황 포스터 (멈춘 채) */}
          <section className="mx-auto max-w-[1000px] px-5 pb-16 md:pb-24">
            <p className="text-sm font-medium text-brand-700">
              <E k="situations.label" def="상황별 예시" />
            </p>
            <h2 className="mt-3 font-display text-xl font-bold leading-snug md:text-2xl">
              <E k="situations.title" def="업종마다 다른 홍보물 간편제작" />
            </h2>
            <SituationGallery />
          </section>

          {/* 6. 요금제 */}
          <section id="plans" className="mx-auto max-w-[1120px] scroll-mt-24 px-5 py-16 md:py-24">
            <PlanTable
              heading={
                <>
                  <p className="text-sm font-medium text-brand-700">
                    <E k="plans.label" def="요금제" />
                  </p>
                  <h2 className="mt-3 font-display text-xl font-bold leading-snug md:text-2xl">
                    <E k="plans.title" def="필요할 때 한 개씩, 외주보다 빠르게" />
                  </h2>
                </>
              }
            />
          </section>

          {/* 7. 자주 묻는 질문: 크몽 고객센터 형식 (분류별 "[분류] 질문", 누르면 답변 화면 /help/질문) */}
          <section id="faq" className="scroll-mt-24 border-t border-line-soft">
            <div className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
              <div className="flex items-end justify-between gap-4">
                <h2 className="text-2xl font-bold">
                  <E k="faq.title2" def="자주 묻는 질문" />
                </h2>
                <Link href="/help" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
                  전체 보기 ›
                </Link>
              </div>
              <div className="mt-10">
                <HelpGrid limit={3} />
              </div>
            </div>
          </section>

          {/* 8. 마지막 안내 */}
          <section className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
            <div className="flex flex-col items-start gap-8 rounded-panel bg-brand-500 p-8 text-white md:flex-row md:items-center md:justify-between md:p-12">
              <h2 className="font-display text-xl font-bold leading-snug md:text-2xl">
                <E k="cta.title" def={"가격이 바뀐 날,\n홍보물도 그날 바꾸세요"} />
              </h2>
              <Link href="/create" className="press inline-flex h-12 shrink-0 items-center rounded-btn bg-white px-6 text-base font-medium text-brand-700 hover:bg-brand-50 active:bg-brand-100">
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
