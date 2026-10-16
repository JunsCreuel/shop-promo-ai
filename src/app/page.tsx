import Link from "next/link";
import { PLAN_ORDER, PLANS, formatPlanPrice } from "@/config/plans";
import { SITE } from "@/config/site";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";

/**
 * 서비스 소개 화면 ( / ). 누구나 볼 수 있다.
 * 가격은 아직 정하지 않아서 "요금 준비 중"으로 보인다 (src/config/plans.ts).
 */

const STEPS: Array<{ title: string; description: string }> = [
  { title: "가게 정보 입력", description: "기본 정보, 메뉴·가격, 이벤트, 사진을 한 번만 넣어 주세요." },
  { title: "AI 문구 고르기", description: "AI 가 만든 문구 중에서 고르고, 마음에 안 드는 칸만 다시 만들거나 직접 고쳐요." },
  { title: "공개하고 연결하기", description: "가게 주소가 생겨요. 네이버 플레이스와 인스타그램 프로필에 걸어 두세요." },
];

const OUTPUTS: Array<{ icon: IconName; title: string; description: string }> = [
  {
    icon: "layout",
    title: "가게 페이지",
    description: "우리 가게만의 주소로 열리는 한 장짜리 소개 페이지. 예약·전화 버튼이 바로 연결돼요.",
  },
  {
    icon: "image",
    title: "배너 이미지",
    description: "이벤트·메뉴판·휴무 공지 배너를 인스타그램 피드와 스토리 크기로 내려받아요.",
  },
  {
    icon: "message",
    title: "SNS·플레이스 글",
    description: "네이버 플레이스 소개글과 소식 글, 인스타그램 게시물 글의 초안을 만들어요.",
  },
];

const PROMISES: string[] = [
  "가격을 한 번 바꾸면 페이지와 배너가 같이 바뀌어요.",
  "디자인은 정해진 템플릿이라 페이지가 깨지지 않아요.",
  "가게 정보에 없는 가격·후기·효과는 AI 가 지어내지 않아요.",
  "의료로 오해될 표현이나 과장된 말은 걸러 내요.",
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Link href="/" className="flex items-center gap-2 text-[17px] font-bold text-ink">
          {SITE.name}
          <span className="text-xs font-normal text-muted">({SITE.nameNote})</span>
        </Link>
        <div className="flex items-center gap-2">
          <ButtonLink href="/login" variant="ghost" size="sm">
            로그인
          </ButtonLink>
          <ButtonLink href="/signup" size="sm">
            회원가입
          </ButtonLink>
        </div>
      </header>

      <main>
        {/* 첫 화면 */}
        <section className="mx-auto max-w-5xl px-4 pt-8 pb-14 sm:pt-16">
          <p className="text-sm font-semibold text-brand-600">에스테틱·피부관리실 원장님을 위한 홍보 서비스</p>
          <h1 className="mt-3 text-[28px] leading-snug font-bold text-ink sm:text-[40px]">
            가게 정보만 한 번 넣어 주세요.
            <br />
            페이지와 배너는 저희가 만들어요.
          </h1>
          <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">
            메뉴와 가격, 이벤트를 입력하면 AI 가 가게 페이지와 배너, 네이버 플레이스·인스타그램 글을 만들어 드려요.
            관리로 바쁜 원장님은 고르고 확인만 하시면 됩니다.
          </p>
          <div className="mt-8 flex flex-col gap-2 sm:flex-row">
            <ButtonLink href="/signup" size="lg">
              회원가입하고 시작하기
            </ButtonLink>
            <ButtonLink href="/s/example-skin" size="lg" variant="secondary">
              예시 가게 페이지 보기
            </ButtonLink>
          </div>
        </section>

        {/* 만들어지는 것 */}
        <section className="bg-surface py-14">
          <div className="mx-auto max-w-5xl px-4">
            <h2 className="text-[22px] font-bold text-ink">무엇이 만들어지나요</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {OUTPUTS.map((o) => (
                <div key={o.title} className="rounded-2xl border border-line bg-canvas p-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                    <Icon name={o.icon} />
                  </div>
                  <h3 className="mt-3 text-[17px] font-bold">{o.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{o.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 사용 순서 */}
        <section className="mx-auto max-w-5xl px-4 py-14">
          <h2 className="text-[22px] font-bold text-ink">이렇게 쓰시면 돼요</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-2xl border border-line bg-surface p-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-[17px] font-bold">{step.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{step.description}</p>
              </li>
            ))}
          </ol>
          <ul className="mt-8 space-y-2.5">
            {PROMISES.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[15px] text-ink">
                <Icon name="check" className="mt-0.5 h-5 w-5 text-brand-600" />
                {p}
              </li>
            ))}
          </ul>
        </section>

        {/* 요금제 */}
        <section className="bg-surface py-14" id="plans">
          <div className="mx-auto max-w-5xl px-4">
            <h2 className="text-[22px] font-bold text-ink">요금제</h2>
            <p className="mt-2 text-[15px] text-muted">
              라이트·스탠다드는 원장님이 직접 쓰시고, 프리미엄은 매니저가 매장에 찾아가 챙겨 드려요.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {PLAN_ORDER.map((id) => {
                const plan = PLANS[id];
                return (
                  <div key={plan.id} className="flex flex-col rounded-2xl border border-line bg-canvas p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[19px] font-bold">{plan.name}</h3>
                      {plan.includesManagerVisit && <Badge tone="brand">매니저 방문</Badge>}
                    </div>
                    <p className="mt-1 text-[15px] leading-relaxed text-muted">{plan.summary}</p>
                    <p className="mt-4 text-[17px] font-bold text-ink">{formatPlanPrice(plan)}</p>
                    <ul className="mt-4 space-y-2">
                      {plan.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2 text-[15px]">
                          <Icon name="check" className="mt-0.5 h-4 w-4 text-brand-600" />
                          {h}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-sm text-muted">요금과 AI 생성 횟수는 출시 전에 안내해 드려요.</p>
          </div>
        </section>

        {/* 마지막 안내 */}
        <section className="mx-auto max-w-5xl px-4 py-16 text-center">
          <h2 className="text-[22px] font-bold text-ink">우리 가게 페이지, 지금 만들어 보세요</h2>
          <div className="mt-6 flex justify-center">
            <ButtonLink href="/signup" size="lg">
              회원가입
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8">
        <div className="mx-auto max-w-5xl px-4 text-sm text-muted">
          <p>
            {SITE.name} ({SITE.nameNote})
          </p>
          <p className="mt-1">사업자 정보와 이용약관·개인정보처리방침은 출시 때 이곳에 안내해 드려요.</p>
          <p className="mt-3 flex gap-4">
            <Link href="/terms" className="underline underline-offset-2 hover:text-ink">
              이용약관
            </Link>
            <Link href="/privacy" className="font-semibold underline underline-offset-2 hover:text-ink">
              개인정보처리방침
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
