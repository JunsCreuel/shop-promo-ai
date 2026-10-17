"use client";

import Link from "next/link";
import { useState } from "react";

const LINKS = [
  { href: "#features", label: "서비스" },
  { href: "/banner", label: "배너 만들기" },
  { href: "#manager", label: "매니저 관리" },
  { href: "#plans", label: "요금제" },
  { href: "#faq", label: "자주 묻는 질문" },
  { href: "/login", label: "로그인" },
];

/** 모바일 상단 메뉴 (md 이상에서는 숨김). 항목을 누르면 닫힌다. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
        className="press inline-flex h-11 w-11 items-center justify-center rounded-btn text-ink hover:bg-subtle active:bg-line-soft"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          {open ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
        </svg>
      </button>
      {/* 열릴 때 위에서 4px 내려오며 200ms, 닫힐 때 150ms */}
      <nav
        aria-hidden={!open}
        inert={!open}
        className={`absolute inset-x-0 top-16 origin-top border-b border-line-soft bg-white px-5 pb-4 shadow-float transition-[opacity,transform,visibility] ease-out ${
          open ? "visible translate-y-0 opacity-100 duration-200" : "invisible -translate-y-1 opacity-0 duration-150"
        }`}
      >
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            onClick={() => setOpen(false)}
            className="flex h-12 items-center border-b border-line-soft text-base text-ink last:border-b-0"
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
