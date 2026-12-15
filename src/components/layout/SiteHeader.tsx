import Link from "next/link";
import { HQ_OPEN, MAKER_OPEN } from "@/lib/site/areas";
import { cookies } from "next/headers";
import { Logo } from "@/components/ui/Logo";
import { buttonClasses } from "@/components/ui/Button";
import { MobileMenu } from "@/components/landing/MobileMenu";
import { CONSULT_HREF, HOME_HREF } from "@/config/site";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";

const TEXT_LINK = "inline-flex h-11 items-center whitespace-nowrap rounded-btn px-3 text-sm font-semibold text-body hover:bg-subtle hover:text-ink";

/**
 * 홈 · 요금제 · 자주 묻는 질문이 같이 쓰는 머리줄 하나 (P-012 audit A: 예전엔 홈 떠 있는 알약 · 요금제 로고만 · 고객센터 셋이 달랐음).
 * DESIGN.md 6장 "머리줄": 높이 64 · 흰 바탕 · 아래 1px line-soft · 로고 왼쪽 · 오른쪽 글자 링크 + 버튼 하나. 떠 있는 알약·흐림 없음.
 * 버튼은 보조 모양: 주황 주 버튼은 화면 안 하나(홈 입력창 · 요금제 아래)만.
 * signedIn 을 안 주면 세션 쿠키가 있는지만 본다 (네트워크 없음 — 이름표만 바뀌고, 누르면 가는 곳에서 로그인을 다시 확인).
 * 첫 화면은 이 머리줄 대신 사진 위 로고 + 상담 신청만 (app/page.tsx). 버튼 = 상담 신청 (MAKER_OPEN 이면 만들기).
 * onHome: 질문이 같은 화면 안 구역(#faq).
 * 본사 길 = "본사·브랜드" 글자 링크 → /brand. 첫 화면에서는 휴대폰에도 보이고 체험 버튼은 메뉴 안으로 (첫 화면 입력 칸과 같은 길이 둘이 되지 않게).
 */
export async function SiteHeader({ signedIn, admin = false, onHome = false }: { signedIn?: boolean; admin?: boolean; onHome?: boolean }) {
  const on = signedIn ?? (await cookies()).has(SESSION_COOKIE_NAME);
  return (
    <header className="sticky top-0 z-30 border-b border-line-soft bg-white">
      <div className="relative mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-5">
        <Link href={HOME_HREF} className="shrink-0 whitespace-nowrap text-lg" aria-label="PROMO 첫 화면">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          {onHome && HQ_OPEN && (
            <Link href="/brand" className={TEXT_LINK}>
              본사·브랜드
            </Link>
          )}
          <nav className="hidden items-center md:flex">
            {!onHome && HQ_OPEN && (
              <Link href="/brand" className={TEXT_LINK}>
                본사·브랜드
              </Link>
            )}
            <Link href={onHome ? "#faq" : "/help"} className={TEXT_LINK}>
              자주 묻는 질문
            </Link>
            {!on && (
              <Link href="/login" className={TEXT_LINK}>
                로그인
              </Link>
            )}
            {on && (
              <Link href="/designs" className={TEXT_LINK}>
                내 디자인
              </Link>
            )}
          </nav>
          {!onHome && (
            <Link href={MAKER_OPEN ? "/create" : CONSULT_HREF} className={`${buttonClasses({ variant: "secondary", size: "sm" })} ml-1 whitespace-nowrap`}>
              {!MAKER_OPEN ? "상담 신청" : on ? "홍보물 만들기" : "무료로 만들어 보기"}
            </Link>
          )}
          <MobileMenu signedIn={on} admin={admin} onHome={onHome} />
        </div>
      </div>
    </header>
  );
}
