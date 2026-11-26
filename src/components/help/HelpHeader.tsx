import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF } from "@/config/site";

/** 고객센터 화면 머리줄 (크몽처럼: 로고 | 고객센터 · 오른쪽 홍보물 만들기) */
export function HelpHeader() {
  return (
    <header className="border-b border-line-soft">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
        <div className="flex items-center gap-4">
          <Link href={HOME_HREF} className="whitespace-nowrap text-lg" aria-label="PROMO 첫 화면">
            <Logo />
          </Link>
          <span aria-hidden className="h-4 w-px bg-line" />
          <Link href="/help" className="text-base font-semibold text-ink">
            고객센터
          </Link>
        </div>
        <Link href="/create" className="press inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
          홍보물 만들기
        </Link>
      </div>
    </header>
  );
}
