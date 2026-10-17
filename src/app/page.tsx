import Link from "next/link";
import { SITE } from "@/config/site";
import { MobileMenu } from "@/components/landing/MobileMenu";
import { Reveal } from "@/components/landing/Reveal";

/**
 * 서비스 소개 화면 ( / ). 누구나 볼 수 있다.
 * 내용 기준: docs/design/business.md (사업 틀). 디자인 규칙: DESIGN.md
 *
 * 섹션 구성 (같은 배치를 연달아 쓰지 않는다)
 * 1. 첫 화면 — 7:5 비대칭 스플릿, 왼쪽 정렬 큰 제목 + 휴대폰 가게 페이지와 X배너 모형
 * 2. 고민 — 큰 글씨 한 문장 + 구분선으로 나눈 3줄 목록
 * 3. 서비스 — 크기가 다른 칸 4개(벤토): 가게 페이지 / 인쇄 배너 / 글 / 가격 일괄 변경
 * 4. 사용 방법 — 번호가 큰 가로 순서도
 * 5. 매니저 — 5:7 반대 방향 스플릿, 월간 방문 리포트 모형
 * 6. 요금제 — 요금 카드 3개
 * 7. 자주 묻는 질문 — 왼쪽 제목 고정, 오른쪽 접는 목록
 * 8. 마지막 안내 — 주황 띠, 왼쪽 정렬
 */

const PAINS = [
  { title: "이벤트 할 때마다 배너 만들기", body: "디자인 앱을 열고, 가격 고치고, 크기 맞추고… 관리하랴 손님 받으랴 시간이 없어요." },
  { title: "가격 바뀌면 여기저기 다시 수정", body: "플레이스, 인스타, 전단지마다 따로 고치다 보면 꼭 한 군데는 옛날 가격이 남아요." },
  { title: "홍보를 맡길 사람이 없어요", body: "외주는 부담되고, 직원에게 맡기기엔 우리 가게 분위기를 잘 몰라요." },
];

const STEPS = [
  { no: "01", title: "가게 정보 한 번 입력", body: "메뉴·가격, 이벤트, 사진, 가게 분위기를 한 번만 넣어 주세요." },
  { no: "02", title: "AI가 문구를 제안", body: "가게 정보로 페이지·배너 문구를 만들고, 마음에 드는 것만 골라요." },
  { no: "03", title: "공개하고 바로 사용", body: "우리 가게 주소가 생기고, 배너는 인쇄 크기 그대로 내려받아요." },
];

const PLANS = [
  {
    name: "라이트",
    desc: "AI로 직접 만드는 1인 샵",
    price: 59000,
    items: ["가게 페이지(자체 주소)", "배너 만들기", "가격 한 번에 바꾸기", "AI 제작 월 40회 · AI 사진 월 10장"],
  },
  {
    name: "스탠다드",
    desc: "SNS까지 AI로 꾸준히 하고 싶은 샵",
    price: 79000,
    items: ["라이트의 모든 기능", "인스타·플레이스 글 초안", "이벤트 아이디어 제안", "AI 제작 월 80회 · AI 사진 월 12장"],
    highlight: true,
  },
  {
    name: "프리미엄",
    desc: "매니저가 직접 찾아가 만들어 드려요",
    price: 400000,
    note: "6개월 이용 기준 (총 240만 원) · 한 달만 체험 59만 원",
    items: [
      "첫 달 가게 페이지 제작 (촬영·입력 포함)",
      "월 1회 방문 점검·촬영",
      "홍보물 디자인 월 4개 (1개당 수정 2회)",
      "인스타 월 8편 · 플레이스 소식 월 4편",
      "월말 리포트",
      "가격·영업시간 변경 무제한",
    ],
  },
];

const FAQS = [
  {
    q: "네이버 플레이스가 있는데 따로 페이지가 필요할까요?",
    a: "플레이스는 검색용, 가게 페이지는 연결용이에요. 인스타 프로필 링크, 카톡으로 보내는 메뉴·가격 안내, 광고 연결처럼 플레이스로는 담기 어려운 곳에 씁니다. 배너를 매번 새로 만들지 않아도 되는 것도 큰 차이예요.",
  },
  {
    q: "디자인을 몰라도 쓸 수 있나요?",
    a: "네. 디자인은 정해진 템플릿이 맡고, 원장님은 가게 정보만 넣으면 돼요. 페이지가 깨지거나 들쭉날쭉해질 일이 없어요.",
  },
  {
    q: "AI가 없는 내용을 지어내지 않나요?",
    a: "가게 정보에 없는 가격·후기·효과는 쓰지 않도록 만들었어요. 가격과 날짜는 AI가 아니라 입력하신 정보 그대로 표시됩니다.",
  },
  {
    q: "프리미엄은 어떻게 이용하나요?",
    a: "6개월 이용이 기본이고 월 40만 원(총 240만 원, 부가세 별도)이에요. 한 번만 받아 보고 싶으시면 한 달 체험을 59만 원에 이용하실 수 있어요. 첫 달에 매장을 방문해 촬영하고 가게 페이지를 만들어 드리고, 매달 방문 점검과 홍보물 디자인 4개, 인스타 게시물 8편, 플레이스 소식 4편, 월말 리포트를 드려요. 디자인은 1개당 2번까지 무료로 고쳐 드리고, 그 뒤로는 1번에 1만 원이에요(문구·색·사진 교체는 수정, 디자인을 통째로 바꾸면 새로 1개 제작으로 셈해요). 가격·영업시간 변경은 횟수 제한 없이 무료예요. 쓰지 않은 제작 개수는 다음 달로 넘어가지 않고, 인쇄비는 따로예요. 요청하시면 영업일 2~3일 안에 첫 시안을 보내 드려요.",
  },
  {
    q: "매니저 방문은 어디까지 오나요? 출장비가 있나요?",
    a: "지금은 부산·울산·경남 매장을 방문해요. 부산은 출장비가 없고, 울산·경남은 방문 1회당 10만 원이에요(부가세 별도). 다른 지역은 따로 상담해 드려요.",
  },
];

const BTN_PRIMARY = "inline-flex h-12 items-center justify-center press rounded-btn bg-brand-700 px-6 text-base font-medium text-white hover:bg-brand-800 active:bg-brand-900";
const BTN_SECONDARY = "inline-flex h-12 items-center justify-center rounded-btn border border-line bg-white press px-6 text-base font-medium text-ink hover:bg-subtle active:bg-line-soft";
const LABEL = "text-sm font-medium text-brand-700";
const H2 = "mt-3 text-xl font-bold leading-snug md:text-2xl";

export default function Home() {
  return (
    <div className="bg-white text-ink">
      {/* 상단 메뉴 */}
      <header className="sticky top-0 z-30 border-b border-line-soft bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href="/" className="whitespace-nowrap text-lg font-bold">
            {SITE.name}
          </Link>
          <nav className="hidden items-center gap-8 text-base text-body md:flex">
            <a href="#features" className="hover:text-ink">서비스</a>
            <Link href="/create" className="hover:text-ink">배너 만들기</Link>
            <a href="#manager" className="hover:text-ink">매니저 관리</a>
            <a href="#plans" className="hover:text-ink">요금제</a>
            <a href="#faq" className="hover:text-ink">자주 묻는 질문</a>
          </nav>
          <div className="flex items-center gap-1">
            <Link href="/login" className="press hidden h-11 items-center whitespace-nowrap rounded-btn px-3 text-sm text-body sm:inline-flex md:inline-flex hover:bg-subtle active:bg-line-soft">
              로그인
            </Link>
            <Link href="/signup" className="press inline-flex h-11 items-center whitespace-nowrap rounded-btn bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
              시작하기
            </Link>
            <MobileMenu />
          </div>
        </div>
      </header>

      <main>
        {/* 1. 첫 화면: 7:5 스플릿 */}
        <section className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 py-16 md:grid-cols-12 md:py-24">
          <div className="md:col-span-7">
            <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-sm font-medium text-brand-700">
              에스테틱·피부관리샵 전용 홍보 서비스
            </span>
            <h1 className="mt-6 text-2xl font-bold leading-tight md:text-3xl">
              가게 정보 한 번이면,
              <br />
              <span className="text-brand-500">홍보물이 알아서</span> 따라와요
            </h1>
            <p className="mt-6 max-w-[480px] text-base text-muted md:text-lg md:leading-relaxed">
              가게 페이지, X배너·현수막, 인스타 글까지. 관리 가격을 70,000원에서 65,000원으로 바꾸면 전부 같이 바뀝니다.
            </p>
            {/* 가게 이름만 넣고 바로 자동 제작으로 */}
            <form action="/create" className="mt-8 flex max-w-[520px] flex-col gap-3 sm:flex-row">
              <label htmlFor="hero-shop-name" className="sr-only">가게 이름</label>
              <input
                id="hero-shop-name"
                name="name"
                maxLength={40}
                placeholder="가게 이름을 넣어 보세요"
                className="h-12 min-w-0 flex-1 rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-2 focus:border-ink"
              />
              <button type="submit" className={BTN_PRIMARY}>
                배너 자동으로 만들기
              </button>
            </form>
            <div className="mt-4 flex flex-wrap gap-x-6 text-sm font-medium">
              <Link href="/banner" className="inline-flex min-h-11 items-center text-body underline-offset-4 hover:underline">
                직접 만들기 →
              </Link>
              <Link href="/signup" className="inline-flex min-h-11 items-center text-body underline-offset-4 hover:underline">
                우리 가게 페이지 만들기 →
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              <li>· 실제 인쇄 크기로 저장</li>
              <li>· 부산·울산·경남 방문 매니저</li>
              <li>· 디자인 몰라도 템플릿으로</li>
            </ul>
          </div>

          {/* 가게 페이지(휴대폰) + X배너 모형 */}
          <div className="relative mx-auto w-full max-w-[400px] md:col-span-5">
            <div className="rounded-[32px] border-4 border-ink bg-white p-4 shadow-float">
              <div className="rounded-card bg-brand-700 p-6 text-white">
                <p className="text-xs opacity-80">해운대 · 피부관리실</p>
                <p className="mt-2 text-lg font-bold">골목 안 조용한 관리실</p>
                <div className="mt-4 flex gap-2">
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-brand-700">예약하기</span>
                  <span className="rounded-full border border-white/60 px-3 py-1 text-xs">전화하기</span>
                </div>
              </div>
              <div className="mt-3 divide-y divide-line-soft">
                {[
                  ["수분 진정 관리", "70,000원"],
                  ["각질 정돈 관리", "60,000원"],
                  ["데콜테·어깨 관리", "55,000원"],
                ].map(([name, price]) => (
                  <div key={name} className="flex justify-between px-2 py-3 text-sm">
                    <span>{name}</span>
                    <span className="font-bold tabular-nums">{price}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* X배너 비율 (1:3) */}
            <div className="absolute -bottom-8 -left-16 hidden h-[240px] w-[80px] flex-col items-center justify-between rounded-btn bg-ink px-2 py-4 text-white shadow-float md:flex">
              <p className="text-sm font-bold">가을 이벤트</p>
              <p className="text-lg font-bold text-brand-300">20%</p>
              <p className="text-xs text-white/70">X배너</p>
            </div>
          </div>
        </section>

        {/* 2. 고민: 큰 글씨 + 구분선 목록 */}
        <section className="border-t border-line-soft">
          <div className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
            <p className={LABEL}>원장님, 이런 적 있으시죠?</p>
            <h2 className="mt-3 max-w-[800px] text-xl font-bold leading-snug md:text-2xl">
              가격 하나 바꾸려고 플레이스, 인스타, 전단지를 따로따로 고치고 계신가요?
            </h2>
            <dl className="mt-12 border-t border-line">
              {PAINS.map((p) => (
                <div key={p.title} className="grid gap-2 border-b border-line py-6 md:grid-cols-12 md:gap-8">
                  <dt className="text-lg font-bold md:col-span-5">{p.title}</dt>
                  <dd className="text-base text-muted md:col-span-7">{p.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 3. 서비스: 벤토 */}
        <section id="features" className="scroll-mt-16 bg-subtle">
          <div className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
            <p className={LABEL}>서비스</p>
            <h2 className={H2}>가게 정보 하나에서 전부 만들어져요</h2>

            <div className="mt-12 grid gap-4 md:grid-cols-6">
              {/* 가게 페이지 (큰 칸) */}
              <Reveal className="flex flex-col justify-between gap-8 rounded-panel bg-white p-8 md:col-span-4 md:row-span-2">
                <div>
                  <p className="text-sm font-medium text-brand-700">가게 페이지</p>
                  <p className="mt-2 text-xl font-bold leading-snug">우리 가게만의 한 장짜리 홈페이지</p>
                  <p className="mt-3 max-w-[440px] text-base text-muted">
                    인스타 프로필 링크, 카톡 상담, 광고 연결에 쓰는 페이지예요. 예약·전화 버튼이 바로 연결돼요.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-card border border-line-soft p-4">
                    <p className="text-xs text-muted">대표 관리</p>
                    <p className="mt-2 text-sm font-medium">수분 진정 관리</p>
                    <p className="mt-1 text-sm font-bold tabular-nums">70,000원</p>
                    <span className="mt-3 inline-flex rounded-full bg-brand-700 px-3 py-1 text-xs font-medium text-white">예약하기</span>
                  </div>
                  <div className="rounded-card border border-line-soft p-4">
                    <p className="text-xs text-muted">메뉴·가격</p>
                    <ul className="mt-2 space-y-1 text-sm">
                      <li className="flex justify-between gap-2"><span>각질 정돈</span><span className="tabular-nums">60,000</span></li>
                      <li className="flex justify-between gap-2"><span>데콜테</span><span className="tabular-nums">55,000</span></li>
                      <li className="flex justify-between gap-2"><span>리프팅</span><span className="tabular-nums">90,000</span></li>
                    </ul>
                  </div>
                  <div className="rounded-card border border-line-soft p-4">
                    <p className="text-xs text-muted">찾아오는 길</p>
                    <p className="mt-2 text-sm">해운대역 3번 출구에서 걸어서 5분</p>
                    <p className="mt-3 text-sm font-medium text-brand-700">길 찾기 →</p>
                  </div>
                </div>
              </Reveal>

              {/* 인쇄 배너 (세로 칸) */}
              <Reveal delay={50} className="flex flex-col justify-between gap-6 rounded-panel bg-brand-50 p-8 md:col-span-2 md:row-span-2">
                <div>
                  <p className="text-sm font-medium text-brand-700">인쇄 배너</p>
                  <p className="mt-2 text-xl font-bold leading-snug">실제로 뽑는 크기 그대로</p>
                </div>
                <ul className="space-y-2 text-sm text-body">
                  <li className="flex justify-between border-b border-brand-100 pb-2"><span>X배너</span><span>600×1800mm</span></li>
                  <li className="flex justify-between border-b border-brand-100 pb-2"><span>현수막</span><span>3m · 5m</span></li>
                  <li className="flex justify-between border-b border-brand-100 pb-2"><span>포스터</span><span>A3 · A2</span></li>
                  <li className="flex justify-between"><span>테이블 POP·안내문</span><span>A5 · A4</span></li>
                </ul>
                <Link href="/banner" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 underline-offset-4 hover:underline">
                  지금 무료로 만들어 보기 →
                </Link>
              </Reveal>

              {/* 글 */}
              <Reveal delay={100} className="rounded-panel bg-white p-8 md:col-span-3">
                <p className="text-sm font-medium text-brand-700">SNS·플레이스 글</p>
                <p className="mt-2 text-lg font-bold">올릴 글 초안까지 준비</p>
                <p className="mt-3 text-base text-muted">네이버 플레이스 소개·소식 글, 인스타 게시물 글, 이벤트 아이디어를 제안해요.</p>
              </Reveal>

              {/* 가격 일괄 변경 */}
              <Reveal delay={150} className="rounded-panel bg-ink p-8 text-white md:col-span-3">
                <p className="text-sm font-medium text-brand-300">가격 한 번에 바꾸기</p>
                <p className="mt-2 text-lg font-bold">
                  <span className="tabular-nums">70,000원</span> <span className="text-white/50">→</span> <span className="tabular-nums">65,000원</span>
                </p>
                <p className="mt-3 text-base text-white/70">가게 페이지, 배너, 가격표에 전부 같이 반영돼요. 옛날 가격이 남지 않아요.</p>
              </Reveal>
            </div>
          </div>
        </section>

        {/* 4. 사용 방법: 가로 순서도 */}
        <section className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
          <p className={LABEL}>사용 방법</p>
          <h2 className={H2}>세 단계면 끝나요</h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3 md:gap-8">
            {STEPS.map((s, i) => (
              <li key={s.no}>
                <Reveal delay={i * 50} className="border-t-2 border-ink pt-6">
                <span className="text-2xl font-bold text-brand-500">{s.no}</span>
                <p className="mt-4 text-lg font-bold">{s.title}</p>
                <p className="mt-2 text-base text-muted">{s.body}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>

        {/* 5. 매니저: 5:7 반대 방향 스플릿 */}
        <section id="manager" className="scroll-mt-16 bg-brand-50">
          <div className="mx-auto grid max-w-[1120px] items-center gap-12 px-5 py-16 md:grid-cols-12 md:py-24">
            {/* 월간 방문 리포트 모형 (실사진이 생기면 매장 방문 사진으로 바꿔도 좋다) */}
            <Reveal className="order-2 rounded-panel bg-white p-8 md:order-1 md:col-span-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted">10월 방문 리포트</p>
                <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-medium text-brand-700">방문 완료</span>
              </div>
              <dl className="mt-6 grid grid-cols-2 gap-4">
                {[
                  ["매장 촬영", "24장"],
                  ["홍보물 제작", "4개"],
                  ["인스타 게시물", "8편"],
                  ["플레이스 소식", "4편"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-card bg-subtle p-4">
                    <dt className="text-sm text-muted">{k}</dt>
                    <dd className="mt-1 text-xl font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-6 border-t border-line-soft pt-4 text-sm text-muted">다음 방문: 11월 둘째 주 · 겨울 보습 이벤트 촬영</p>
            </Reveal>
            <div className="order-1 md:order-2 md:col-span-7 md:pl-8">
              <p className={LABEL}>프리미엄 매니저 관리</p>
              <h2 className={H2}>
                사람이 직접
                <br />
                매장으로 찾아갑니다
              </h2>
              <p className="mt-6 max-w-[520px] text-base text-muted">
                에스테틱을 직접 운영해 온 매니저가 한 달에 한 번 매장에 들러 가게 분위기와 시그니처 관리를 보고, 그달 올릴 홍보물을 만들어 드려요.
              </p>
              <ul className="mt-8 space-y-3 text-base">
                {["첫 달: 매장 촬영, 가게 페이지 제작", "매달: 방문 점검과 홍보물 4개, 인스타 8편", "월말: 무엇을 했고 다음 달엔 뭘 할지 리포트"].map((t) => (
                  <li key={t} className="flex gap-3">
                    <span className="text-brand-700">✓</span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 6. 요금제 */}
        <section id="plans" className="mx-auto max-w-[1120px] scroll-mt-16 px-5 py-16 md:py-24">
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <p className={LABEL}>요금제</p>
              <h2 className={H2}>우리 가게에 맞게 고르세요</h2>
            </div>
            <p className="text-sm text-muted">모든 가격은 부가세 별도입니다.</p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {PLANS.map((p, i) => (
              <Reveal key={p.name} delay={i * 50} className="h-full">
              <div
                className={`flex h-full flex-col rounded-card p-8 ${p.highlight ? "border-2 border-brand-500" : "border border-line"}`}
              >
                <div className="flex items-center gap-2">
                  <p className="text-xl font-bold">{p.name}</p>
                  {p.highlight && <span className="rounded-full bg-brand-100 px-3 py-1 text-sm font-medium text-brand-700">추천</span>}
                </div>
                <p className="mt-1 text-sm text-muted">{p.desc}</p>
                <p className="mt-6">
                  <span className="text-sm text-muted">월 </span>
                  <span className="text-2xl font-bold tabular-nums">{p.price.toLocaleString("ko-KR")}</span>
                  <span className="text-sm font-medium">원</span>
                  <span className="ml-1 text-sm text-muted">(VAT 별도)</span>
                </p>
                {p.note && <p className="mt-2 text-sm font-medium text-brand-700">{p.note}</p>}
                <ul className="mt-6 flex-1 space-y-3 border-t border-line-soft pt-6">
                  {p.items.map((i) => (
                    <li key={i} className="flex gap-2 text-sm text-body">
                      <span className="text-brand-700">✓</span>
                      {i}
                    </li>
                  ))}
                </ul>
                <Link href="/signup" className={`mt-8 w-full ${p.highlight ? BTN_PRIMARY : BTN_SECONDARY}`}>
                  {p.name}로 시작하기
                </Link>
              </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 7. 자주 묻는 질문: 왼쪽 제목 고정 */}
        <section id="faq" className="scroll-mt-16 bg-subtle">
          <div className="mx-auto grid max-w-[1120px] gap-8 px-5 py-16 md:grid-cols-12 md:py-24">
            <div className="md:col-span-4">
              <div className="md:sticky md:top-24">
                <p className={LABEL}>자주 묻는 질문</p>
                <h2 className={H2}>궁금한 점을
                  <br className="hidden md:block" /> 모았어요</h2>
              </div>
            </div>
            <div className="divide-y divide-line border-y border-line md:col-span-8">
              {FAQS.map((f) => (
                <details key={f.q} className="group py-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                    {f.q}
                    <span className="text-faint transition-transform duration-200 ease-out group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-4 text-base text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 8. 마지막 안내 */}
        <section className="mx-auto max-w-[1120px] px-5 py-16 md:py-24">
          <div className="flex flex-col items-start gap-8 rounded-panel bg-brand-500 p-8 text-white md:flex-row md:items-center md:justify-between md:p-12">
            <h2 className="text-xl font-bold leading-snug md:text-2xl">
              홍보는 맡기고,
              <br />
              관리에만 집중하세요
            </h2>
            <Link href="/signup" className="press inline-flex h-12 shrink-0 items-center rounded-btn bg-white px-6 text-base font-medium text-brand-700 hover:bg-brand-50 active:bg-brand-100">
              우리 가게 페이지 만들기
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line-soft py-12">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-5 text-sm text-muted md:flex-row md:justify-between">
          <p>
            {SITE.name} ({SITE.nameNote}) · 사업자 정보 준비 중
          </p>
          <div className="flex gap-4">
            <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-ink">이용약관</Link>
            <Link href="/privacy" className="inline-flex min-h-11 items-center font-medium hover:text-ink">개인정보처리방침</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
