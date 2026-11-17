import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF, SITE } from "@/config/site";
import { MobileMenu } from "@/components/landing/MobileMenu";
import { HeroInput } from "@/components/landing/HeroInput";
import { ShowcaseStrip } from "@/components/landing/ShowcaseStrip";
import { HeroScene } from "@/components/landing/story/HeroScene";
import { RevealWords } from "@/components/landing/story/RevealWords";
import { Chapters } from "@/components/landing/story/Chapters";
import { PlanTable } from "@/components/pricing/PlanTable";
import { Editable as E, SiteTextProvider } from "@/components/content/SiteText";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { getSessionUser } from "@/lib/auth/session";
import { getSiteContent } from "@/lib/content/store";
import { landingShowcase } from "@/lib/showcase/store";
import { DEFAULT_SHOWCASE } from "@/lib/showcase/defaults";

/**
 * 서비스 소개 화면 ( / ). 2026-11-17 새로 만듦 — 사용자 지시 "Trek 버전을 좀 밝게", 기법 출처 docs/design/landing-references.md.
 * 색이 아니라 기법을 가져왔다: 결과물을 종이 물건처럼 3D 로 띄운 첫 화면 + 맥락 쪽지, 같은 가게가 끝까지 따라가는 챕터,
 * 페이지 안 체험(01 적기), 큰 두 줄 제목(둘째 줄만 주황). 디자인 규칙: DESIGN.md (6장 "첫 화면 히어로").
 *
 * 구성
 * 1. 떠 있는 알약 메뉴
 * 2. 첫 화면 — 왼쪽 제목·입력창, 오른쪽 결과물 3장 + 쪽지. 뒤에 앞 결과물을 흐리게 깔아 밝게 녹임
 * 3. 예시 띠 (관리자가 올린 결과물, 없으면 기본)
 * 4. 큰 한 문장
 * 5. 챕터 01 적기 · 02 고르기 · 03 고치고 뽑기
 * 6. 요금제 · 7. 자주 묻는 질문 · 8. 마지막 안내
 *
 * 움직임: 결과물 회전목마·마우스 기울이기·쪽지 바꾸기(HeroScene), 낱말 하나씩(RevealWords), 02 고정 장면(Chapters).
 * 화면 밖에서는 멈추고 움직임 줄이기 설정이면 마지막 장면으로 멈춘다. 글자는 <E k="…"> 로 관리자가 그 자리에서 고친다.
 */

const FAQS = [
  {
    q: "디자인을 몰라도 쓸 수 있나요?",
    a: "네. 한 줄만 적으면 배치·글꼴·색까지 정해 시안 4장을 보여 드려요. 마음에 안 드는 부분은 말로 적거나 눌러서 바로 고치면 돼요.",
  },
  {
    q: "가격이나 전화번호가 틀리게 나오지 않나요?",
    a: "가격·할인율·전화번호는 사장님이 적은 값을 그대로 써요. 효과를 과장하는 문구는 쓰지 않아요.",
  },
  {
    q: "인쇄소에 바로 맡길 수 있나요?",
    a: "X배너 600×1800mm, 현수막, A2·A3 포스터처럼 실제 크기로 다운로드해요. 스탠다드·프로는 인쇄용 고화질 파일을 받을 수 있어요.",
  },
  {
    q: "크레딧은 어떻게 쓰이나요?",
    a: "새 디자인 1장에 200크레딧, 말로 고치기는 100크레딧이에요. 편집기에서 직접 고치고 다운로드하는 건 크레딧을 쓰지 않아요.",
  },
  {
    q: "만든 디자인은 저장되나요?",
    a: "내 디자인에 자동으로 저장되고, 언제든 다시 열어 고칠 수 있어요. 보관 기간은 요금제에 따라 달라요.",
  },
];

const POINTS = ["시안 4장", "실제 인쇄 크기", "말로 고치기"];
const STATEMENT = ["머릿속에만", "있던", "이번", "행사를", "가게", "앞에", "거는", "홍보물로."];

export default async function Home({ searchParams }: PageProps<"/">) {
  const [content, user, { home }, showcase] = await Promise.all([getSiteContent(), getSessionUser(), searchParams, landingShowcase()]);
  // 로그인했으면 첫 화면 대신 작업 화면으로 (관리자는 ?home=1 로 첫 화면 글자를 고치러 들어온다)
  if (user && home !== "1") redirect("/create");
  return (
    <SiteTextProvider texts={content.texts} lists={content.lists} admin={user?.role === "manager"}>
      <div className="bg-white text-ink">
        {/* 1. 떠 있는 알약 메뉴 */}
        <header className="sticky top-0 z-30 px-4 pt-3">
          <div className="relative mx-auto flex h-16 max-w-[1120px] items-center justify-between rounded-full border border-line-soft bg-white/85 pl-6 pr-2 shadow-float backdrop-blur">
            <Link href={HOME_HREF} className="whitespace-nowrap text-lg" aria-label="PROMO 첫 화면">
              <Logo />
            </Link>
            <nav className="hidden items-center gap-8 text-base text-body md:flex">
              <a href="#how" className="hover:text-ink">
                만드는 법
              </a>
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
                  <LogoutButton className="hidden h-11 px-3 sm:inline-flex" />
                  <Link href="/create" className="press inline-flex h-11 items-center whitespace-nowrap rounded-full bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
                    만들기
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
              <MobileMenu />
            </div>
          </div>
        </header>

        <main>
          {/* 2. 첫 화면: 결과물 회전목마 + 뒤 배경 + 맥락 쪽지 (HeroScene), 왼쪽 글은 여기서 그려 넘긴다 */}
          <HeroScene>
                <p className="inline-flex rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-700">
                  <E k="home2.hero.label" def="동네 가게 홍보물 스튜디오" />
                </p>
                <h1 className="mt-6 font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">
                  <span className="block">
                    <E k="home2.hero.line1" def="적은 그대로," />
                  </span>
                  <span className="block text-brand-500">
                    <E k="home2.hero.line2" def="걸 수 있게." />
                  </span>
                </h1>
                <p className="mt-6 max-w-[480px] text-base text-body md:text-lg">
                  <E k="home2.hero.sub" def="가게 이름과 이번 행사만 적으면 X배너·포스터·현수막·카드뉴스 시안 4장이 나와요." />
                </p>
                <HeroInput tone="light" className="mt-8" />
                <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
                  {POINTS.map((p) => (
                    <li key={p} className="inline-flex items-center gap-2">
                      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                      {p}
                    </li>
                  ))}
                </ul>
          </HeroScene>

          {/* 3. 예시 띠 */}
          <div className="px-5">
            <ShowcaseStrip cards={showcase.length ? showcase : DEFAULT_SHOWCASE} tone="light" />
          </div>

          {/* 4. 큰 한 문장: 스크롤에 맞춰 낱말 하나씩 진해짐 */}
          <section className="mx-auto max-w-[920px] px-5 py-24 text-center md:py-32">
            <RevealWords words={STATEMENT} className="font-display text-2xl font-bold leading-snug md:text-3xl" />
          </section>

          {/* 5. 챕터 */}
          <Chapters />

          {/* 6. 요금제 */}
          <section id="plans" className="mx-auto max-w-[1120px] scroll-mt-24 px-5 py-16 md:py-24">
            <p className="text-sm font-medium text-brand-700">
              <E k="plans.label" def="요금제" />
            </p>
            <h2 className="mt-3 font-display text-xl font-bold leading-snug md:text-2xl">
              <E k="plans.title" def="크레딧으로 만들고, 매달 자동 결제" />
            </h2>
            <div className="mt-12">
              <PlanTable />
            </div>
          </section>

          {/* 7. 자주 묻는 질문 */}
          <section id="faq" className="scroll-mt-24 bg-subtle">
            <div className="mx-auto grid max-w-[1120px] gap-8 px-5 py-16 md:grid-cols-12 md:py-24">
              <div className="md:col-span-4">
                <div className="md:sticky md:top-28">
                  <p className="text-sm font-medium text-brand-700">
                    <E k="faq.label" def="자주 묻는 질문" />
                  </p>
                  <h2 className="mt-3 font-display text-xl font-bold leading-snug md:text-2xl">
                    <E k="faq.title" def={"궁금한 점을\n모았어요"} />
                  </h2>
                </div>
              </div>
              <div className="divide-y divide-line border-y border-line md:col-span-8">
                {FAQS.map((f, i) => (
                  <details key={f.q} className="group py-6">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                      <E k={`home2.faq.${i}.q`} def={f.q} />
                      <span className="text-faint transition-transform duration-200 ease-out group-open:rotate-45">+</span>
                    </summary>
                    <p className="mt-4 text-base text-muted">
                      <E k={`home2.faq.${i}.a`} def={f.a} />
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          {/* 8. 마지막 안내 */}
          <section className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
            <div className="flex flex-col items-start gap-8 rounded-panel bg-brand-500 p-8 text-white md:flex-row md:items-center md:justify-between md:p-12">
              <h2 className="font-display text-xl font-bold leading-snug md:text-2xl">
                <E k="cta.title" def={"홍보물은 PROMO에게,\n사장님은 간편하게"} />
              </h2>
              <Link href="/create" className="press inline-flex h-12 shrink-0 items-center rounded-btn bg-white px-6 text-base font-medium text-brand-700 hover:bg-brand-50 active:bg-brand-100">
                <E k="cta.button" def="무료로 1장 만들어 보기" />
              </Link>
            </div>
          </section>
        </main>

        <footer className="border-t border-line-soft py-12">
          <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-5 text-sm text-muted md:flex-row md:justify-between">
            <p>{SITE.name} · 사업자 정보 준비 중</p>
            <div className="flex gap-4">
              <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-ink">
                이용약관
              </Link>
              <Link href="/privacy" className="inline-flex min-h-11 items-center font-medium hover:text-ink">
                개인정보처리방침
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </SiteTextProvider>
  );
}
