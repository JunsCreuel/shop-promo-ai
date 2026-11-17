import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF, SITE } from "@/config/site";
import { MobileMenu } from "@/components/landing/MobileMenu";
import { Reveal } from "@/components/landing/Reveal";
import { HeroPrompt } from "@/components/landing/HeroPrompt";
import { PlanTable } from "@/components/pricing/PlanTable";
import { Editable as E, SiteTextProvider } from "@/components/content/SiteText";
import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { getSiteContent } from "@/lib/content/store";
import { ShowcaseStrip } from "@/components/landing/ShowcaseStrip";
import { landingShowcase } from "@/lib/showcase/store";
import { DEFAULT_SHOWCASE } from "@/lib/showcase/defaults";

/**
 * 서비스 소개 화면 ( / ). 누구나 볼 수 있다.
 * 내용 기준: CLAUDE.md 요금제 결정(월 자동결제 AI 배너 제작). 디자인 규칙: DESIGN.md
 *
 * 섹션 구성 (같은 배치를 연달아 쓰지 않는다)
 * 1. 첫 화면 — 어두운 사진 배경 + 질문형 제목 + 유리 입력창 (+ 조건 설정) + 아래 예시 띠(PROMO 가 만든 세트 카드가 옆으로 흐름, 2026-11-17)
 * 2. 고민 — 큰 글씨 한 문장 + 구분선으로 나눈 3줄 목록
 * 3. 서비스 — 크기가 다른 칸 4개(벤토): AI 디자인 / 인쇄 크기 / 말로 고치기 / 바로 고치기·저장
 * 4. 사용 방법 — 번호가 큰 가로 순서도
 * 6. 요금제 — 크레딧 요금제 (components/pricing/PlanTable, /pricing 과 같음)
 * 7. 자주 묻는 질문 — 왼쪽 제목 고정, 오른쪽 접는 목록
 * 8. 마지막 안내 — 주황 띠, 왼쪽 정렬
 *
 * 글자는 <E k="…" def="…"> 로 감싼다: 관리자가 "수정"을 켜면 그 자리에서 고치고 바로 저장 (lib/content/store)
 */

const PAINS = [
  { title: "맡기면 며칠, 비용도 매번", body: "외주는 한 장에 몇만 원이고, 문구 하나 고치는 데도 하루가 걸려요." },
  { title: "직접 만들면 티가 나요", body: "무료 템플릿은 옆 가게와 똑같고, 우리 가게 분위기가 살지 않아요." },
  { title: "크기마다 처음부터", body: "X배너, 현수막, 포스터, 인스타까지 크기가 바뀔 때마다 다시 만들어요." },
];

const STEPS = [
  { no: "01", title: "한 줄로 적기", body: "가게 이름, 이벤트, 원하는 분위기를 적거나 홈페이지 주소를 붙여 넣어요." },
  { no: "02", title: "디자인과 사진까지 한 번에", body: "스타일과 문구를 정하고, 어울리는 사진을 새로 찍어 한 장으로 완성해요." },
  { no: "03", title: "고치고 다운로드", body: "말로 고치거나 눌러서 바로 고친 뒤, 인쇄 크기 그대로 다운로드해요." },
];

const FAQS = [
  {
    q: "디자인을 몰라도 쓸 수 있나요?",
    a: "네. 한 줄만 적으면 배치·글꼴·색·사진까지 정해 드려요. 마음에 안 드는 부분은 말로 적거나 눌러서 바로 고치면 돼요.",
  },
  {
    q: "없는 내용을 지어내지 않나요?",
    a: "가격·할인율·전화번호는 사장님이 적은 내용만 써요. 자료에 없는 숫자는 서버가 한 번 더 확인해서 지우고, 효과를 과장하는 문구도 쓰지 않아요.",
  },
  {
    q: "인쇄소에 바로 맡길 수 있나요?",
    a: "X배너 600×1800mm, 현수막, A2·A3 포스터처럼 실제 크기로 다운로드해요. 스탠다드·프로는 사진을 키운 인쇄용 고화질 파일을 받을 수 있어요.",
  },
  {
    q: "크레딧은 어떻게 쓰이나요?",
    a: "새 디자인 1장에 200크레딧, 사진 다시 만들기(시안 4장)는 150크레딧, 말로 고치기는 100크레딧이에요. 편집기에서 직접 고치고 다운로드하는 건 크레딧을 쓰지 않아요.",
  },
  {
    q: "만든 디자인은 저장되나요?",
    a: "내 디자인에 자동으로 저장되고, 언제든 다시 열어 고칠 수 있어요. 보관 기간은 요금제에 따라 달라요.",
  },
];

const LABEL = "text-sm font-medium text-brand-700";
const H2 = "mt-3 text-xl font-bold leading-snug md:text-2xl";

export default async function Home({ searchParams }: PageProps<"/">) {
  const [content, user, { home }, showcase] = await Promise.all([getSiteContent(), getSessionUser(), searchParams, landingShowcase()]);
  // 로그인했으면 첫 화면 대신 작업 화면으로 (관리자는 ?home=1 로 첫 화면 글자를 고치러 들어온다)
  if (user && home !== "1") redirect("/create");
  return (
    <SiteTextProvider texts={content.texts} lists={content.lists} admin={user?.role === "manager"}>
    <div className="bg-white text-ink">
      {/* 상단 메뉴 */}
      <header className="sticky top-0 z-30 border-b border-line-soft bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href={HOME_HREF} className="whitespace-nowrap font-display text-lg font-bold" aria-label="PROMO 첫 화면">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-8 text-base text-body md:flex">
            <a href="#features" className="hover:text-ink">서비스</a>
            <Link href="/create" className="hover:text-ink">배너 만들기</Link>
            <a href="#plans" className="hover:text-ink">요금제</a>
            <a href="#faq" className="hover:text-ink">자주 묻는 질문</a>
          </nav>
          <div className="flex items-center gap-1">
            {/* 로그인한 상태면 로그아웃·만들기 (관리자 세션이 남아 있는지 바로 보이게) */}
            {user ? (
              <>
                <LogoutButton className="hidden h-11 px-3 sm:inline-flex" />
                <Link href="/create" className="press inline-flex h-11 items-center whitespace-nowrap rounded-btn bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
                  만들기
                </Link>
              </>
            ) : (
              <>
                <Link href="/login" className="press hidden h-11 items-center whitespace-nowrap rounded-btn px-3 text-sm text-body sm:inline-flex md:inline-flex hover:bg-subtle active:bg-line-soft">
                  로그인
                </Link>
                <Link href="/signup" className="press inline-flex h-11 items-center whitespace-nowrap rounded-btn bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
                  시작하기
                </Link>
              </>
            )}
            <MobileMenu />
          </div>
        </div>
      </header>

      <main>
        {/* 1. 첫 화면: 어두운 사진 배경 + 타이핑 제목 + "만들기 시작" 버튼 (수노처럼 작업 화면으로) */}
        <section className="relative isolate overflow-hidden bg-[#140d09] px-5 pb-20 pt-20 md:pb-28 md:pt-28">
          {/* eslint-disable-next-line @next/next/no-img-element -- 배경 장식 사진 */}
          <img src="/styles/directors_cut.jpg" alt="" aria-hidden className="absolute inset-0 -z-10 h-full w-full scale-110 object-cover opacity-70 blur-2xl" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(20,13,9,0.2),rgba(20,13,9,0.85)_75%)]" />
          <HeroPrompt />
          <div className="mt-6 flex flex-wrap justify-center gap-x-6 text-sm font-medium">
            <Link href="/banner" className="inline-flex min-h-11 items-center text-white/60 underline-offset-4 hover:text-white hover:underline">
              템플릿으로 직접 만들기 →
            </Link>
          </div>
          {/* 예시 띠: PROMO 로 만든 결과물 그림(배너·포스터·전단·카드뉴스)이 옆으로 흐름 (관리자가 /admin/showcase 에서 올린 것, 없으면 기본 9장) */}
          <ShowcaseStrip cards={showcase.length ? showcase : DEFAULT_SHOWCASE} />
        </section>

        {/* 2. 고민: 큰 글씨 + 구분선 목록 */}
        <section className="border-t border-line-soft">
          <div className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
            <p className={LABEL}><E k="pains.label" def="사장님, 이런 적 있으시죠?" /></p>
            <h2 className="mt-3 max-w-[800px] text-xl font-bold leading-snug md:text-2xl">
              <E k="pains.title" def="이벤트 배너 하나 만들려고 반나절을 쓰고 계신가요?" />
            </h2>
            <dl className="mt-12 border-t border-line">
              {PAINS.map((p, i) => (
                <div key={p.title} className="grid gap-2 border-b border-line py-6 md:grid-cols-12 md:gap-8">
                  <dt className="text-lg font-bold md:col-span-5"><E k={`pains.${i}.title`} def={p.title} /></dt>
                  <dd className="text-base text-muted md:col-span-7"><E k={`pains.${i}.body`} def={p.body} /></dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 3. 서비스: 벤토 */}
        <section id="features" className="scroll-mt-16 bg-subtle">
          <div className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
            <p className={LABEL}><E k="features.label" def="서비스" /></p>
            <h2 className={H2}><E k="features.title" def="문장 한 줄이 걸 수 있는 홍보물이 돼요" /></h2>

            <div className="mt-12 grid gap-4 md:grid-cols-6">
              {/* AI 디자인 (큰 칸) */}
              <Reveal className="flex flex-col justify-between gap-8 rounded-panel bg-white p-8 md:col-span-4 md:row-span-2">
                <div>
                  <p className="text-sm font-medium text-brand-700"><E k="bento.ai.label" def="AI 디자인" /></p>
                  <p className="mt-2 text-xl font-bold leading-snug"><E k="bento.ai.title" def="원하는 느낌만 적으면 스타일·문구·사진까지" /></p>
                  <p className="mt-4 inline-flex max-w-full items-center gap-2 truncate rounded-full border border-line-soft bg-subtle px-4 py-2 text-sm text-body">
                    <E k="bento.ai.example" def="해운대 피부관리실, 가을 이벤트 첫 방문 20% · 고급스럽게" />
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { src: "/styles/directors_cut.jpg", name: "영화 속 한 장면" },
                    { src: "/styles/giant_object.jpg", name: "한눈에 꽂히는 제품" },
                    { src: "/styles/opt_out_editorial.jpg", name: "조용한 고급스러움" },
                  ].map((st) => (
                    <figure key={st.src}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- 스타일 예시 사진 */}
                      <img src={st.src} alt="" className="aspect-[9/14] w-full rounded-card object-cover" loading="lazy" />
                      <figcaption className="mt-2 text-xs text-muted">{st.name}</figcaption>
                    </figure>
                  ))}
                </div>
              </Reveal>

              {/* 인쇄 크기 (세로 칸) */}
              <Reveal delay={50} className="flex flex-col justify-between gap-6 rounded-panel bg-brand-50 p-8 md:col-span-2 md:row-span-2">
                <div>
                  <p className="text-sm font-medium text-brand-700"><E k="bento.size.label" def="인쇄 크기" /></p>
                  <p className="mt-2 text-xl font-bold leading-snug"><E k="bento.size.title" def="실제로 뽑는 크기 그대로" /></p>
                </div>
                <ul className="space-y-2 text-sm text-body">
                  <li className="flex justify-between border-b border-brand-100 pb-2"><span>X배너</span><span>600×1800mm</span></li>
                  <li className="flex justify-between border-b border-brand-100 pb-2"><span>현수막</span><span>3m</span></li>
                  <li className="flex justify-between border-b border-brand-100 pb-2"><span>포스터</span><span>A3 · A2</span></li>
                  <li className="flex justify-between border-b border-brand-100 pb-2"><span>안내문</span><span>A4</span></li>
                  <li className="flex justify-between"><span>인스타 피드</span><span>1:1</span></li>
                </ul>
                <Link href="/create" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 underline-offset-4 hover:underline">
                  <E k="bento.size.cta" def="무료로 1장 만들어 보기 →" />
                </Link>
              </Reveal>

              {/* 말로 고치기 */}
              <Reveal delay={100} className="rounded-panel bg-white p-8 md:col-span-3">
                <p className="text-sm font-medium text-brand-700"><E k="bento.edit.label" def="말로 고치기" /></p>
                <p className="mt-2 text-lg font-bold"><E k="bento.edit.title" def="“제목 더 크게, 색은 따뜻하게”" /></p>
                <p className="mt-3 text-base text-muted"><E k="bento.edit.body" def="적은 대로 고친 새 버전을 만들어요. 원본은 그대로 남아요." /></p>
              </Reveal>

              {/* 바로 고치기·저장 */}
              <Reveal delay={150} className="rounded-panel bg-ink p-8 text-white md:col-span-3">
                <p className="text-sm font-medium text-brand-300"><E k="bento.live.label" def="바로 고치기 · 자동 저장" /></p>
                <p className="mt-2 text-lg font-bold"><E k="bento.live.title" def="글자를 눌러 그 자리에서" /></p>
                <p className="mt-3 text-base text-white/70"><E k="bento.live.body" def="크기·색·위치를 바로 바꾸고, 만든 디자인은 내 디자인에 자동으로 저장돼요." /></p>
              </Reveal>
            </div>
          </div>
        </section>

        {/* 4. 사용 방법: 가로 순서도 */}
        <section className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
          <p className={LABEL}><E k="steps.label" def="사용 방법" /></p>
          <h2 className={H2}><E k="steps.title" def="세 단계면 끝나요" /></h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3 md:gap-8">
            {STEPS.map((s, i) => (
              <li key={s.no}>
                <Reveal delay={i * 50} className="border-t-2 border-ink pt-6">
                <span className="text-2xl font-bold text-brand-500">{s.no}</span>
                <p className="mt-4 text-lg font-bold"><E k={`steps.${i}.title`} def={s.title} /></p>
                <p className="mt-2 text-base text-muted"><E k={`steps.${i}.body`} def={s.body} /></p>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>

        {/* 6. 요금제 */}
        <section id="plans" className="mx-auto max-w-[1120px] scroll-mt-16 px-5 py-16 md:py-24">
          <p className={LABEL}><E k="plans.label" def="요금제" /></p>
          <h2 className={H2}><E k="plans.title" def="크레딧으로 만들고, 매달 자동 결제" /></h2>
          <div className="mt-12">
            <PlanTable />
          </div>
        </section>

        {/* 7. 자주 묻는 질문: 왼쪽 제목 고정 */}
        <section id="faq" className="scroll-mt-16 bg-subtle">
          <div className="mx-auto grid max-w-[1120px] gap-8 px-5 py-16 md:grid-cols-12 md:py-24">
            <div className="md:col-span-4">
              <div className="md:sticky md:top-24">
                <p className={LABEL}><E k="faq.label" def="자주 묻는 질문" /></p>
                <h2 className={H2}><E k="faq.title" def={"궁금한 점을\n모았어요"} /></h2>
              </div>
            </div>
            <div className="divide-y divide-line border-y border-line md:col-span-8">
              {FAQS.map((f, i) => (
                <details key={f.q} className="group py-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                    <E k={`faq.${i}.q`} def={f.q} />
                    <span className="text-faint transition-transform duration-200 ease-out group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-4 text-base text-muted"><E k={`faq.${i}.a`} def={f.a} /></p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 8. 마지막 안내 */}
        <section className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
          <div className="flex flex-col items-start gap-8 rounded-panel bg-brand-500 p-8 text-white md:flex-row md:items-center md:justify-between md:p-12">
            <h2 className="text-xl font-bold leading-snug md:text-2xl">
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
          <p>
            {SITE.name} · 사업자 정보 준비 중
          </p>
          <div className="flex gap-4">
            <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-ink">이용약관</Link>
            <Link href="/privacy" className="inline-flex min-h-11 items-center font-medium hover:text-ink">개인정보처리방침</Link>
          </div>
        </div>
      </footer>
    </div>
    </SiteTextProvider>
  );
}
