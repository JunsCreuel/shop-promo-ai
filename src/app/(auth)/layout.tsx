import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF } from "@/config/site";
import type { ReactNode } from "react";

/**
 * 로그인·회원가입 화면 틀 (2026-11-17 사용자 지시: 어두운 바탕 위에 가운데 뜬 흰 카드 하나).
 * 카드 위 가운데 로고, 오른쪽 위 닫기(첫 화면으로).
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink/45 px-4 py-10">
      <div className="relative w-full max-w-[440px] rounded-panel bg-white px-6 pb-8 pt-12 shadow-float md:px-10">
        <Link href={HOME_HREF} aria-label="닫기" className="press absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-ink">
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </Link>
        <div className="mb-8 text-center text-2xl text-ink">
          <Logo />
        </div>
        {children}
      </div>
    </div>
  );
}
