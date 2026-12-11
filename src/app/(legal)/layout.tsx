import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF } from "@/config/site";
import type { ReactNode } from "react";

/** 이용약관·개인정보처리방침 화면 틀 (누구나 볼 수 있음, 미리 그려 둠) */
export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link
            href={HOME_HREF}
            className="text-[17px] font-bold text-ink"
            aria-label="PROMO 첫 화면"
          >
            <Logo />
          </Link>
          <nav className="flex gap-4 text-sm text-muted">
            <Link href="/terms" className="hover:text-ink">
              이용약관
            </Link>
            <Link href="/privacy" className="hover:text-ink">
              개인정보처리방침
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}
