"use client";

import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF } from "@/config/site";
import { LogoutButton } from "@/components/auth/LogoutButton";

export type AppLink = { href: string; label: string; accent?: boolean };

/**
 * 로그인 뒤 화면(만들기·카드뉴스·내 디자인·템플릿) 위쪽 머리줄.
 * PC(md 이상) = 메뉴를 한 줄로, 휴대폰 = 메뉴 버튼을 눌러 펼치는 목록 (글자가 세로로 쪼개지지 않게).
 */
export function AppHeader({ links, logout = true }: { links: AppLink[]; logout?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="relative z-30 border-b border-line-soft bg-white">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-5">
        <Link href={HOME_HREF} className="shrink-0 whitespace-nowrap font-display text-lg font-bold" aria-label="PROMO 첫 화면">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`inline-flex h-11 items-center whitespace-nowrap rounded-btn px-3 text-sm ${l.accent ? "font-semibold text-brand-700 hover:bg-brand-50" : "text-body hover:bg-subtle"}`}
            >
              {l.label}
            </Link>
          ))}
          {logout && <LogoutButton className="h-11 whitespace-nowrap px-3" />}
        </nav>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
          className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-btn text-ink hover:bg-subtle active:bg-line-soft md:hidden"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            {open ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
          </svg>
        </button>
      </div>
      {/* 휴대폰 메뉴: 열릴 때 위에서 4px 내려오며 200ms, 닫힐 때 150ms */}
      <nav
        aria-hidden={!open}
        inert={!open}
        className={`absolute inset-x-0 top-16 origin-top border-b border-line-soft bg-white px-5 pb-3 shadow-float transition-[opacity,transform,visibility] ease-out md:hidden ${
          open ? "visible translate-y-0 opacity-100 duration-200" : "invisible -translate-y-1 opacity-0 duration-150"
        }`}
      >
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            onClick={() => setOpen(false)}
            className={`flex h-12 items-center border-b border-line-soft text-base ${l.accent ? "font-semibold text-brand-700" : "text-ink"}`}
          >
            {l.label}
          </Link>
        ))}
        {logout && <LogoutButton className="mt-1 h-12 w-full justify-start px-0 text-base" />}
      </nav>
    </header>
  );
}
