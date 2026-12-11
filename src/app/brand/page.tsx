import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { HQ_OPEN } from "@/lib/site/areas";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { StoreExample } from "@/components/brand/StoreExample";
import { TextCheck } from "@/components/landing/TextCheck";
import { TitleBar } from "@/components/landing/TitleBar";

export const metadata: Metadata = { title: "본사 · 브랜드" };

const CONSULT = "/pricing?kind=brand#consult";
const SECTION = "mx-auto max-w-[880px] px-5 py-14 md:py-20";
const SECTION_TITLE =
  "whitespace-pre-line font-display text-2xl font-extrabold leading-tight tracking-tight md:text-3xl";

/** 일 | 본사 | PROMO — 지금 하는 방식대로 (본사 계정 승인 · 앱 전달 전에는 담당자가 파일로 확인받고 다운로드해 전달) */
const ROLES = [
  ["브랜드 규칙", "로고 · 대표 색 · 꼭 넣을 말", "hq"],
  ["홍보 주제", "신메뉴 · 할인 · 시즌", "hq"],
  ["시안 제작", "담당자 + PROMO", "promo"],
  ["시안 확인", "담당자가 시안 파일로 확인받음", "hq"],
  ["매장 정보 넣기", "매장 이름 · 전화 · 주소", "promo"],
  ["가격 · 날짜 대조", "입력한 가격과 날짜를 시안과 대조", "promo"],
  ["매장판 전달", "다운로드해 전달", "promo"],
] as const;

const FAQ = [
  ["매장이 몇 곳이어도 되나요?", "매장 수는 상담 때 정해요."],
  ["매장 부탁도 받나요?", "매장 부탁을 받을지는 상담 때 본사와 정해요."],
  ["비용은 어떻게 정하나요?", "가격은 상담 때 안내해요."],
] as const;

const Dot = () => <span className="mx-auto block h-3 w-3 rounded-full bg-ink" aria-label="맡음" />;

/** 본사 · 브랜드 소개 ( /brand ): 예시 먼저 → 역할 표 → 정확성 → 질문 → 상담 신청(관리 서비스 화면 신청서, 본사 갈래) */
export default async function BrandPage() {
  // 본사용 화면을 닫아 둔 동안은 관리자만 (손님은 첫 화면으로)
  if (!HQ_OPEN && (await getSessionUser().catch(() => null))?.role !== "manager") redirect("/");
  return (
    <div className="min-h-screen bg-white pb-20 text-ink md:pb-0">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-[880px] px-5 pb-14 pt-12 md:pb-20 md:pt-16">
          <h1 className="text-center font-display text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">
            시안 한 장,
            <br />
            모든 매장으로
            <TitleBar />
          </h1>
          <div className="mt-8 md:mt-10">
            <StoreExample />
          </div>
        </section>

        <section className={SECTION}>
          <h2 className={SECTION_TITLE}>{"본사가 하는 일,\nPROMO가 하는 일"}</h2>
          <table className="mt-8 w-full border-collapse text-left md:mt-10">
            <thead>
              <tr className="border-b border-line text-sm text-muted">
                <th className="py-3 font-semibold">일</th>
                <th className="w-16 py-3 text-center font-semibold md:w-24">본사</th>
                <th className="w-16 py-3 text-center font-semibold md:w-24">PROMO</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map(([work, sub, who]) => (
                <tr key={work} className="border-b border-line-soft">
                  <td className="py-4">
                    <span className="block text-base font-semibold">{work}</span>
                    <span className="mt-0.5 block text-sm text-muted">{sub}</span>
                  </td>
                  <td className="py-4">{who === "hq" && <Dot />}</td>
                  <td className="py-4">{who === "promo" && <Dot />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className={SECTION}>
          <h2 className={SECTION_TITLE}>{"입력한 가격과 날짜를\n시안과 대조해요"}</h2>
          <TextCheck className="mt-8 md:mt-12" />
        </section>

        <section className={SECTION}>
          <h2 className={SECTION_TITLE}>자주 묻는 질문</h2>
          <ul className="mt-8 divide-y divide-line-soft border-y border-line-soft md:mt-10">
            {FAQ.map(([q, a]) => (
              <li key={q}>
                <details className="group">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-semibold md:text-lg [&::-webkit-details-marker]:hidden">
                    <span className="break-keep">{q}</span>
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="shrink-0 text-muted transition-transform group-open:rotate-90"
                      aria-hidden
                    >
                      <path d="M8 5l5 5-5 5" />
                    </svg>
                  </summary>
                  <p className="pb-5 text-base text-body">{a}</p>
                </details>
              </li>
            ))}
          </ul>
        </section>

        {/* 마지막 면: PC 는 여기 주 버튼, 휴대폰은 바닥에 늘 붙은 버튼 하나 (주황은 한 화면에 하나) */}
        <section className="mx-auto max-w-[880px] px-5 pb-16 md:pb-24">
          <div className="flex flex-col items-start gap-6 rounded-panel bg-ink p-8 text-white md:flex-row md:items-center md:justify-between md:p-12">
            <h2 className="font-display text-xl font-bold leading-snug md:text-2xl">
              본사 · 브랜드 문의
            </h2>
            <Link
              href={CONSULT}
              className="press hidden h-12 shrink-0 items-center rounded-btn bg-brand-700 px-6 text-base font-semibold text-white hover:bg-brand-800 md:inline-flex"
            >
              상담 신청
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line-soft bg-white px-5 py-3 md:hidden">
        <Link
          href={CONSULT}
          className="press flex h-12 w-full items-center justify-center rounded-btn bg-brand-700 text-base font-semibold text-white hover:bg-brand-800"
        >
          상담 신청
        </Link>
      </div>
    </div>
  );
}
