import type { Metadata } from "next";
import { HQ_OPEN } from "@/lib/site/areas";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SITE } from "@/config/site";
import { baseFromHeaders, ogFor } from "@/lib/og";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HeroInput } from "@/components/landing/HeroInput";
import { SituationGallery } from "@/components/landing/SituationGallery";
import { HeroScene } from "@/components/landing/story/HeroScene";
import { TypingTitle } from "@/components/landing/TypingTitle";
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
import { webRegOpen } from "@/lib/clients/app";
import { upcomingDays } from "@/components/auto-banner/agent/firstOffer";

/**
 * 서비스 소개 화면 ( / ). 2026-11-17 처음 만듦(Trek 밝게) → 2026-11-26 P-012 묶음 4 로 다시 짬:
 * 대표 승인 "홈 6구역" + 대표 결정 "아임웹식 가운데 첫 화면"(원리만, docs/design/ux-review-2026-11-26/imweb.md).
 *
 * 구성 (2026-12-10 첫 화면 시안 A: 사장님 첫 화면 + 본사는 머리줄 링크 · 중간 본사 띠 · /brand)
 * 분위기 (2026-12-10 쇼케이스형, DESIGN.md "첫 화면 쇼케이스"): 제목 끝 주황 막대 · 결과물 칸(큰 칸 + 작은 칸 둘) · 단계와 이번 달 홍보는 카드 칸
 * 머리줄 SiteHeader (첫 화면에서는 "본사·브랜드" 링크, 체험 버튼은 메뉴 안)
 * ① 첫 화면: 큰 제목 → 입구 → 결과물 쇼케이스 → 누적 숫자 작게. 입구 = 사이트 가게 등록이 열렸으면 "우리 가게 등록하기" 버튼 하나, 아니면 만들기 입력창
 * ② 관리 서비스: 등록 뒤 생기는 일 4단계(누가 하는지) + 해 드리는 일 2 (없는 기능 카드는 뺌) · 만들기 입력창일 때만 전후 시연
 * ③ 업종 예시 · 이번 달 홍보(견본 가게, 다가오는 날) · ④ 정확성(전화 띠 없는 견본) · 본사 띠 · 자주 묻는 질문 3 · 마지막 ink 면 · 공용 푸터
 * 회색(subtle)은 결과물 무대(②③④)에만. 예전 큰 한 문장(낱말 하나씩 진해짐)·회전목마·기울이기는 장식 움직임이라 뺌.
 * 사장님 후기·사용자 수 같은 숫자는 실제로 모이기 전 넣지 않는다. 글자는 <E k="…"> 로 관리자가 그 자리에서 고친다.
 */

/** 공유 미리보기 카드 (P-001): 카카오톡 등에 첫 화면 주소를 붙이면 제목·설명·그림(public/og.png) 카드가 뜬다. 그림 주소는 요청 주소로 만든다 */
export async function generateMetadata(): Promise<Metadata> {
  const title = `${SITE.name} | ${SITE.tagline}`;
  return {
    title: { absolute: title },
    description: SITE.description,
    ...ogFor({ title, description: SITE.description, base: baseFromHeaders(await headers()) }),
  };
}

/** 누적 숫자 표기: 100 넘으면 아래 자리를 버리고 "+" (812 → 800+, 1,234 → 1,200+, 12,345 → 12,000+) */
function countLabel(n: number): string {
  if (n < 100) return String(n);
  const step = n < 1000 ? 100 : n < 10000 ? 100 : 1000;
  return `${(Math.floor(n / step) * step).toLocaleString("ko-KR")}+`;
}

const SECTION = "mx-auto max-w-[1120px] px-5 py-16 md:py-24";
const SECTION_TITLE =
  "whitespace-pre-line font-display text-2xl font-extrabold leading-tight tracking-tight md:text-3xl";
/** 첫 화면 질문 3 (어떤 서비스 · 표기 · 휴대폰 저장 — 관리 서비스와 닿는 것). 나머지는 "전체 보기" → /help */
const HOME_FAQ = ["what-is-promo", "numbers-as-written", "save-on-phone"]
  .map(findArticle)
  .filter((a): a is HelpArticle => Boolean(a));

/** 관리 서비스 진행 — 단계 이름 · 누가 하는지 · 그 단계에서 하는 일 (앱 탭 · 버튼 말) */
const SERVICE_STEPS = [
  ["가게 등록", "사장님", "가게 이름 · 업종 · 지역 · 사진"],
  ["대화", "사장님 · PROMO 매니저", "홍보물 부탁 · 가게 정보 변경"],
  ["시안 확인", "PROMO 담당자 → 사장님", "좋아요 · 고쳐 주세요"],
  ["받은 홍보물", "사장님", "사진첩에 저장"],
] as const;
/** 이번 달 홍보 견본 가게 (지어낸 이름 — 사장님 앱 견본과 같은 가게) */
const PLAN_SHOP = { name: "느린 오후", industry: "cafe", label: "카페·디저트·베이커리" };
const kstDay = (now: Date) => {
  const k = new Date(now.getTime() + 9 * 3600_000);
  return `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일`;
};

export default async function Home({ searchParams }: PageProps<"/">) {
  const [content, user, { home }, generated] = await Promise.all([
    getSiteContent(),
    getSessionUser(),
    searchParams,
    getGenerated(),
  ]);
  // 로그인했으면 첫 화면 대신 작업 화면으로 (관리자는 ?home=1 로 첫 화면 글자를 고치러 들어온다)
  if (user && home !== "1") redirect("/create");
  const now = new Date();
  // 사이트 가게 등록이 열렸으면(방침 공고 뒤 · 관리자는 미리) 첫 칸이 가게 등록 입구, 아니면 지금 만들기 입력창
  const regOpen = webRegOpen(now, user?.role);
  const plan = upcomingDays(PLAN_SHOP.industry, now)
    .filter((d) => d.what)
    .slice(0, 3);
  return (
    <SiteTextProvider texts={content.texts} lists={content.lists} admin={user?.role === "manager"}>
      <div className="bg-white text-ink">
        <FunnelPing step="landing" />
        {/* 1. 머리줄 — 요금제·자주 묻는 질문과 같은 하나 (P-012, 예전 = 떠 있는 알약 + 흐림). 주황 주 버튼은 입력창 하나 */}
        <SiteHeader signedIn={Boolean(user)} admin={user?.role === "manager"} onHome />

        <main>
          {/* ① 첫 화면 (아임웹식 가운데, 2026-11-26 대표): 큰 제목 → 입구 → 아래 결과물 줄 (HeroScene) → 누적 숫자 작게 */}
          <HeroScene
            after={
              generated &&
              generated.total > 0 && (
                <p className="text-sm font-semibold text-muted tabular-nums">
                  <E k="home2.hero.countName" def="누적 생성" /> {countLabel(generated.total)}장 ·{" "}
                  {kstDay(now)} 기준
                </p>
              )
            }
          >
            {regOpen ? (
              <>
                <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">
                  <TypingTitle
                    k1="home5.hero.line1"
                    def1="가게 마케팅은"
                    k2="home5.hero.line2"
                    def2="프로모로"
                  />
                </h1>
                {/* 버튼 하나 → 가게 등록 화면 (가게 이름은 그 화면에서, 로그인은 이때) */}
                <div className="mt-8 flex flex-col items-center gap-2 md:mt-10">
                  <ButtonLink href="/my-shop">
                    <E k="home4.hero.button" def="우리 가게 등록하기" />
                  </ButtonLink>
                  <Link
                    href="/create"
                    className="inline-flex h-11 items-center text-sm font-semibold text-muted hover:text-ink"
                  >
                    무료로 만들어 보기 ›
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">
                  <TypingTitle
                    k1="home5.hero.line1"
                    def1="가게 마케팅은"
                    k2="home5.hero.line2"
                    def2="프로모로"
                  />
                </h1>
                <HeroInput tone="light" className="mx-auto mt-10" />
              </>
            )}
          </HeroScene>

          {/* ② 관리 서비스 — 등록 뒤 생기는 일을 단계로 (누가 하는지) + 해 드리는 일 2 (없는 기능 카드는 뺌) */}
          <section id="service" className={`${SECTION} scroll-mt-20`}>
            <h2 className={SECTION_TITLE}>
              <E k="service.title" def="PROMO 관리 서비스" />
            </h2>
            <ol className="mt-8 grid grid-cols-2 gap-2.5 md:mt-12 md:grid-cols-4 md:gap-4">
              {SERVICE_STEPS.map(([name, who, what], i) => (
                <li key={name} className="rounded-card border border-line-soft p-4 md:p-6">
                  <p className="text-sm font-bold tabular-nums text-muted">
                    {String(i + 1).padStart(2, "0")}
                  </p>
                  <p className="mt-1 text-base font-bold md:text-lg">{name}</p>
                  <p className="mt-2 text-sm text-muted">{who}</p>
                  <p className="mt-1 text-sm text-body md:text-base">{what}</p>
                </li>
              ))}
            </ol>
            <ServiceWork className="mt-3" limit={2} />
            <ButtonLink href="/pricing#consult" variant="secondary" className="mt-8">
              <E k="service.button" def="상담 신청" />
            </ButtonLink>
          </section>

          {/* 등록 입구일 때는 시연할 글이 없어 전후 시연을 뺀다 — 만들기 입력창일 때만 (적은 글 → 포스터, 4초 되풀이) */}
          {!regOpen && (
            <section className={SECTION} aria-label="적은 글로 만든 포스터">
              <BeforeAfter />
            </section>
          )}

          {/* ③ 업종 예시: 업종 탭 → 상황 포스터 (휴대폰 한 장씩 넘기기, PC 3칸) */}
          <section className={SECTION}>
            <h2 className={SECTION_TITLE}>
              {/* 2026-11-27 카피·디자인 기준집 (예전 "손쉽고 간편한 홍보물 제작" = 뜻 중복). 새 키 — 예전 키에 관리자가 고친 글이 남아 있어도 새 글이 보이게 */}
              <E k="situations.title3" def="업종별 홍보물 예시" />
            </h2>
            <SituationGallery />
          </section>

          {/* 이번 달 홍보 — 관리 서비스가 한 가게에 매달 제안하는 것 (견본 가게, 날짜 · 홍보는 firstOffer.ts SEASONS 의 다가오는 날 그대로) */}
          {plan.length > 0 && (
            <section className={SECTION}>
              <h2 className={SECTION_TITLE}>
                <E k="home4.plan.title" def="이번 달 홍보" />
              </h2>
              <p className="mt-3 text-sm font-semibold text-muted">
                {PLAN_SHOP.name} · {PLAN_SHOP.label}
              </p>
              <ul className="mt-6 grid grid-cols-2 gap-2.5 md:mt-10 md:grid-cols-3 md:gap-4">
                {plan.map((d) => (
                  <li
                    key={`${d.month}-${d.day}-${d.name}`}
                    className={plan.length === 1 ? "col-span-2 md:col-span-1" : undefined}
                  >
                    <Link
                      href="/create"
                      className="flex h-full flex-col rounded-card border border-line-soft p-4 hover:border-line md:p-6"
                    >
                      <span className="text-sm tabular-nums text-muted">
                        {d.month}월 {d.day}일 · 포스터
                      </span>
                      <span className="mt-1 text-base font-semibold text-ink md:text-lg">
                        {d.what}
                      </span>
                      <span className="mt-auto pt-4 text-sm font-semibold text-ink">
                        만들어 보기 ›
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* ④ 정확성: 적은 숫자·날짜·전화번호가 그대로 (글자 검사를 통과한 그림만 드림) */}
          <section className={SECTION}>
            <h2 className={SECTION_TITLE}>
              {/* 2026-11-27 기준집 (예전 "글자 하나까지 확인해요" = 넘치는 약속, 숫자 없는 엉터리 줄은 못 잡음). 새 키 */}
              <E k="home3.check.title2" def={"입력한 가격과 날짜를\n시안과 대조해요"} />
            </h2>
            <TextCheck className="mt-8 md:mt-12" />
          </section>

          {/* 본사 띠 — 본사 길은 머리줄 링크와 여기 두 곳 (주황은 첫 칸 하나라 보조 버튼), HQ_OPEN 일 때만 */}
          {HQ_OPEN && (
            <section className="mx-auto max-w-[1120px] px-5">
              <div className="flex flex-col items-start gap-5 rounded-panel border border-line-soft p-6 md:flex-row md:items-center md:justify-between md:p-8">
                <h2 className="text-xl font-bold md:text-2xl">
                  <E k="home4.hq.title" def="프랜차이즈 본사용 관리 서비스" />
                </h2>
                <ButtonLink href="/brand" variant="secondary">
                  <E k="home4.hq.button" def="본사·브랜드 문의" />
                </ButtonLink>
              </div>
            </section>
          )}

          {/* ⑥ 자주 묻는 질문 3 (크몽 고객센터 형식, 답변은 /help/질문) + 마지막 ink 면 */}
          <section id="faq" className="scroll-mt-20">
            <div className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
              <div className="flex items-end justify-between gap-4">
                <h2 className={SECTION_TITLE}>
                  <E k="faq.title2" def="자주 묻는 질문" />
                </h2>
                <Link
                  href="/help"
                  className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink"
                >
                  전체 보기 ›
                </Link>
              </div>
              {/* 질문 3개만 (P-012 홈 6구역 "질문 3"). 예전 HelpGrid limit 3 은 분류마다 3개씩이라 9개였음 */}
              <ul className="mt-8 divide-y divide-line-soft border-y border-line-soft md:mt-10">
                {HOME_FAQ.map((a) => (
                  <li key={a.slug}>
                    <Link
                      href={`/help/${a.slug}`}
                      className="flex min-h-16 items-center justify-between gap-4 py-4 text-base font-semibold text-ink hover:text-body md:text-lg"
                    >
                      <span className="break-keep">{a.q}</span>
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="shrink-0 text-muted"
                        aria-hidden
                      >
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
                <E k="cta.title2" def={"우리 가게\n홍보 담당"} />
              </h2>
              {/* 버튼 = 첫 칸 주 버튼과 같은 길 */}
              <Link
                href={regOpen ? "/my-shop" : "/create"}
                className="press inline-flex h-12 shrink-0 items-center rounded-btn bg-brand-700 px-6 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900"
              >
                {regOpen ? (
                  <E k="home4.hero.button" def="우리 가게 등록하기" />
                ) : (
                  <E k="cta.button" def="무료로 만들어 보기" />
                )}
              </Link>
            </div>
          </section>
        </main>

        <SiteFooter />
      </div>
    </SiteTextProvider>
  );
}
