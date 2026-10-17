import Link from "next/link";
import { SITE } from "@/config/site";

/**
 * 서비스 소개 화면 ( / ). 누구나 볼 수 있다.
 * 내용 기준: docs/design/business.md (사업 틀). 가격은 아직 정하지 않아 표시하지 않는다.
 */

const PAINS = [
  { title: "이벤트 할 때마다 배너 만들기", body: "디자인 앱을 열고, 가격 고치고, 크기 맞추고… 관리하랴 손님 받으랴 시간이 없어요." },
  { title: "가격 바뀌면 여기저기 다시 수정", body: "플레이스, 인스타, 전단지마다 따로 고치다 보면 꼭 한 군데는 옛날 가격이 남아요." },
  { title: "홍보를 맡길 사람이 없어요", body: "외주는 부담되고, 직원에게 맡기기엔 우리 가게 분위기를 잘 몰라요." },
];

const STEPS = [
  { no: "01", title: "가게 정보 한 번 입력", body: "메뉴·가격, 이벤트, 사진, 가게 분위기를 한 번만 넣어 주세요." },
  { no: "02", title: "AI가 문구를 제안", body: "가게 정보로 페이지·배너 문구를 만들고, 마음에 드는 것만 골라요." },
  { no: "03", title: "공개하고 바로 사용", body: "우리 가게 주소가 생기고, 배너는 인스타 크기로 바로 내려받아요." },
];

const FEATURES = [
  {
    tag: "가게 페이지",
    title: "우리 가게만의 한 장짜리 홈페이지",
    body: "인스타 프로필 링크, 카톡 상담, 광고 연결에 쓰는 페이지. 예약·전화 버튼이 바로 연결돼요.",
  },
  {
    tag: "배너",
    title: "이벤트·가격표·공지 배너를 클릭 몇 번에",
    body: "인스타 피드·세로·스토리 크기로 한 번에. 가격과 날짜는 가게 정보에서 그대로 가져와요.",
  },
  {
    tag: "SNS·플레이스 글",
    title: "올릴 글 초안까지 준비",
    body: "네이버 플레이스 소개·소식 글, 인스타 게시물 글, 이벤트 아이디어를 제안해요.",
  },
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

export default function Home() {
  return (
    <div className="bg-white text-[#191f28]">
      {/* 상단 메뉴 */}
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" className="text-[18px] font-bold tracking-tight">
            {SITE.name}
          </Link>
          <nav className="hidden items-center gap-8 text-[15px] text-[#4e5968] md:flex">
            <a href="#features" className="hover:text-[#191f28]">서비스</a>
            <Link href="/banner" className="hover:text-[#191f28]">배너 만들기</Link>
            <a href="#manager" className="hover:text-[#191f28]">매니저 관리</a>
            <a href="#plans" className="hover:text-[#191f28]">요금제</a>
            <a href="#faq" className="hover:text-[#191f28]">자주 묻는 질문</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="rounded-lg px-3 py-2 text-[15px] text-[#4e5968] hover:bg-[#f2f4f6]">
              로그인
            </Link>
            <Link href="/signup" className="rounded-lg bg-[#2f5d50] px-4 py-2 text-[15px] font-medium text-white hover:bg-[#264c41]">
              시작하기
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 첫 화면 */}
        <section className="bg-gradient-to-b from-[#f3f7f5] to-white">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:grid-cols-2 md:py-24">
            <div>
              <span className="inline-block rounded-full bg-[#e3eee9] px-3 py-1.5 text-[13px] font-medium text-[#2f5d50]">
                에스테틱·피부관리샵 전용 홍보 서비스
              </span>
              <h1 className="mt-5 text-[34px] font-bold leading-[1.3] tracking-tight md:text-[48px]">
                가게 정보 한 번이면,
                <br />
                <span className="text-[#2f5d50]">홍보물이 알아서</span> 따라와요
              </h1>
              <p className="mt-5 text-[17px] leading-relaxed text-[#4e5968]">
                가게 페이지, 이벤트 배너, SNS 글까지.
                <br className="hidden md:block" /> 가격을 한 번 바꾸면 전부 같이 바뀝니다.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/signup" className="rounded-xl bg-[#2f5d50] px-6 py-4 text-[16px] font-medium text-white hover:bg-[#264c41]">
                  우리 가게 페이지 만들기
                </Link>
                <Link href="/banner" className="rounded-xl border border-[#d1d6db] bg-white px-6 py-4 text-[16px] font-medium hover:bg-[#f9fafb]">
                  배너 만들어 보기
                </Link>
              </div>
            </div>

            {/* 미리보기 그림 (휴대폰 + 배너) */}
            <div className="relative mx-auto w-full max-w-[420px]">
              <div className="rounded-[32px] border-[6px] border-[#191f28] bg-white p-4 shadow-2xl">
                <div className="rounded-2xl bg-[#2f5d50] p-5 text-white">
                  <p className="text-[12px] opacity-80">성수동 · 피부관리실</p>
                  <p className="mt-2 text-[20px] font-bold leading-snug">골목 안 조용한 관리실</p>
                  <div className="mt-4 flex gap-2">
                    <span className="rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-[#2f5d50]">예약하기</span>
                    <span className="rounded-full border border-white/60 px-3 py-1.5 text-[12px]">전화하기</span>
                  </div>
                </div>
                <div className="mt-3 space-y-2">
                  {[
                    ["수분 진정 관리", "70,000원"],
                    ["각질 정돈 관리", "60,000원"],
                    ["데콜테·어깨 관리", "55,000원"],
                  ].map(([name, price]) => (
                    <div key={name} className="flex justify-between rounded-xl bg-[#f9fafb] px-4 py-3 text-[13px]">
                      <span>{name}</span>
                      <span className="font-bold text-[#2f5d50]">{price}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="absolute -bottom-6 -left-4 w-[150px] rotate-[-6deg] rounded-2xl bg-[#c9a77c] p-4 text-white shadow-xl md:-left-12">
                <p className="text-[11px] opacity-90">이벤트 배너</p>
                <p className="mt-1 text-[16px] font-bold leading-tight">가을 첫 방문 이벤트</p>
              </div>
            </div>
          </div>
        </section>

        {/* 고민 */}
        <section className="mx-auto max-w-6xl px-5 py-20">
          <p className="text-center text-[15px] font-medium text-[#2f5d50]">원장님, 이런 고민 있으셨죠?</p>
          <h2 className="mt-3 text-center text-[26px] font-bold md:text-[34px]">관리하기도 바쁜데, 홍보까지</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {PAINS.map((p) => (
              <div key={p.title} className="rounded-2xl bg-[#f9fafb] p-7">
                <p className="text-[18px] font-bold">{p.title}</p>
                <p className="mt-3 text-[15px] leading-relaxed text-[#4e5968]">{p.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 사용 방법 */}
        <section className="bg-[#f3f7f5] py-20">
          <div className="mx-auto max-w-6xl px-5">
            <p className="text-center text-[15px] font-medium text-[#2f5d50]">사용 방법</p>
            <h2 className="mt-3 text-center text-[26px] font-bold md:text-[34px]">딱 세 단계면 끝나요</h2>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {STEPS.map((s) => (
                <div key={s.no} className="rounded-2xl bg-white p-7 shadow-sm">
                  <span className="text-[28px] font-bold text-[#c9d9d2]">{s.no}</span>
                  <p className="mt-3 text-[19px] font-bold">{s.title}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#4e5968]">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 기능 */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <p className="text-center text-[15px] font-medium text-[#2f5d50]">서비스</p>
          <h2 className="mt-3 text-center text-[26px] font-bold md:text-[34px]">
            가게 정보 하나에서
            <br className="md:hidden" /> 전부 만들어져요
          </h2>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.tag} className="rounded-2xl border border-[#e5e8eb] p-7">
                <span className="rounded-md bg-[#e3eee9] px-2.5 py-1 text-[13px] font-medium text-[#2f5d50]">{f.tag}</span>
                <p className="mt-4 text-[19px] font-bold leading-snug">{f.title}</p>
                <p className="mt-3 text-[15px] leading-relaxed text-[#4e5968]">{f.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-col items-start gap-3 rounded-2xl bg-[#191f28] p-8 text-white md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[20px] font-bold">가격을 한 번 바꾸면, 페이지와 배너가 전부 같이 바뀌어요</p>
              <p className="mt-2 text-[15px] text-white/70">여기저기 따로 고치다 옛날 가격이 남는 일이 없어요.</p>
            </div>
            <Link href="/signup" className="shrink-0 rounded-xl bg-white px-5 py-3 text-[15px] font-medium text-[#191f28]">
              시작하기
            </Link>
          </div>
        </section>

        {/* 매니저 */}
        <section id="manager" className="scroll-mt-20 bg-[#f3f7f5] py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 md:grid-cols-2">
            <div>
              <p className="text-[15px] font-medium text-[#2f5d50]">프리미엄 매니저 관리</p>
              <h2 className="mt-3 text-[26px] font-bold leading-snug md:text-[34px]">
                사람이 직접
                <br />
                매장으로 찾아갑니다
              </h2>
              <p className="mt-5 text-[16px] leading-relaxed text-[#4e5968]">
                에스테틱을 직접 운영해 온 매니저가 가게 분위기와 시그니처 관리를 파악하고, 첫 세팅부터 매달 올릴 콘텐츠까지 함께 챙겨요.
              </p>
            </div>
            <ul className="space-y-3">
              {["첫 방문: 매장 점검, 사진 촬영, 정보 입력", "정기 방문: 플레이스 정비와 운영 조언", "매달: 콘텐츠 계획과 제작, 월간 리포트"].map((t) => (
                <li key={t} className="flex items-center gap-3 rounded-2xl bg-white p-5 text-[16px] shadow-sm">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2f5d50] text-[13px] text-white">✓</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 요금제 */}
        <section id="plans" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <p className="text-center text-[15px] font-medium text-[#2f5d50]">요금제</p>
          <h2 className="mt-3 text-center text-[26px] font-bold md:text-[34px]">우리 가게에 맞게 고르세요</h2>
          <p className="mt-3 text-center text-[15px] text-[#8b95a1]">모든 가격은 부가세 별도입니다.</p>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {PLANS.map((p) => (
              <div
                key={p.name}
                className={`flex flex-col rounded-2xl p-7 ${p.highlight ? "border-2 border-[#2f5d50] shadow-lg" : "border border-[#e5e8eb]"}`}
              >
                <p className="text-[22px] font-bold">{p.name}</p>
                <p className="mt-1 text-[15px] text-[#4e5968]">{p.desc}</p>
                <p className="mt-5">
                  <span className="text-[15px] text-[#4e5968]">월 </span>
                  <span className="text-[30px] font-bold">{p.price.toLocaleString("ko-KR")}</span>
                  <span className="text-[17px] font-medium">원</span>
                  <span className="ml-1 text-[13px] text-[#8b95a1]">(VAT 별도)</span>
                </p>
                {p.note && <p className="mt-1 text-[14px] font-medium text-[#2f5d50]">{p.note}</p>}
                <ul className="mt-5 flex-1 space-y-2.5">
                  {p.items.map((i) => (
                    <li key={i} className="flex gap-2 text-[15px]">
                      <span className="text-[#2f5d50]">✓</span>
                      {i}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/signup"
                  className={`mt-7 rounded-xl py-3.5 text-center text-[15px] font-medium ${p.highlight ? "bg-[#2f5d50] text-white" : "bg-[#f2f4f6]"}`}
                >
                  {p.name}로 시작하기
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* 자주 묻는 질문 */}
        <section id="faq" className="scroll-mt-20 bg-[#f9fafb] py-20">
          <div className="mx-auto max-w-3xl px-5">
            <h2 className="text-center text-[26px] font-bold md:text-[34px]">자주 묻는 질문</h2>
            <div className="mt-10 space-y-3">
              {FAQS.map((f) => (
                <details key={f.q} className="group rounded-2xl bg-white p-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-medium">
                    {f.q}
                    <span className="text-[#8b95a1] transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-4 text-[15px] leading-relaxed text-[#4e5968]">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 마지막 안내 */}
        <section className="mx-auto max-w-6xl px-5 py-20">
          <div className="rounded-3xl bg-[#2f5d50] px-6 py-14 text-center text-white">
            <h2 className="text-[26px] font-bold leading-snug md:text-[34px]">
              홍보는 맡기고,
              <br className="md:hidden" /> 관리에만 집중하세요
            </h2>
            <Link href="/signup" className="mt-8 inline-block rounded-xl bg-white px-7 py-4 text-[16px] font-medium text-[#2f5d50]">
              우리 가게 페이지 만들기
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e5e8eb] py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 text-[13px] text-[#8b95a1] md:flex-row md:justify-between">
          <p>
            {SITE.name} ({SITE.nameNote}) · 사업자 정보 준비 중
          </p>
          <div className="flex gap-4">
            <Link href="/terms" className="hover:text-[#4e5968]">이용약관</Link>
            <Link href="/privacy" className="font-medium hover:text-[#4e5968]">개인정보처리방침</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
