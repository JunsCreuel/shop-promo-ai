"use client";

import { HQ_OPEN } from "@/lib/site/areas";
import Link from "next/link";
import { useState } from "react";
import { LogoutButton } from "@/components/auth/LogoutButton";

// 요금제·질문은 첫 화면이면 같은 화면 안 구역, 다른 화면(요금제·자주 묻는 질문)이면 그 화면으로 (P-012 머리줄 하나)
const PLANS = (onHome: boolean) => ({ href: "/pricing", label: "관리 서비스" });
const FAQ = (onHome: boolean) => ({ href: onHome ? "#faq" : "/help", label: "자주 묻는 질문" });
const BRAND = { href: "/brand", label: "본사·브랜드" };
/** 본사 링크는 HQ_OPEN 일 때만 */
const hq = (): { href: string; label: string }[] => (HQ_OPEN ? [BRAND] : []);
const GUEST = (onHome: boolean) => [
  { href: "/create", label: "홍보물 만들기" },
  PLANS(onHome),
  ...hq(),
  FAQ(onHome),
  { href: "/login", label: "로그인" },
];
const SIGNED_IN = (onHome: boolean) => [
  { href: "/create", label: "홍보물 만들기" },
  { href: "/designs", label: "내 디자인" },
  { href: "/me", label: "마이페이지" },
  PLANS(onHome),
  ...hq(),
  FAQ(onHome),
];
const ADMIN = [{ href: "/admin/stats", label: "관리자 화면" }];

/**
 * 모바일 상단 메뉴 (md 이상에서는 숨김). 항목을 누르면 닫힌다.
 * 2026-11-20 사용자 지적 "관리자 계정 로그인 상태인데 메뉴에 로그인이라고 뜬다" → 로그인했으면 내 디자인·내 정보·로그아웃, 관리자면 관리자 화면.
 */
export function MobileMenu({
  signedIn = false,
  admin = false,
  onHome = true,
}: {
  signedIn?: boolean;
  admin?: boolean;
  onHome?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const links = signedIn ? [...SIGNED_IN(onHome), ...(admin ? ADMIN : [])] : GUEST(onHome);
  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
        className="press inline-flex h-11 w-11 items-center justify-center rounded-btn text-ink hover:bg-subtle active:bg-line-soft"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden
        >
          {open ? <path d="M5 5l10 10M15 5L5 15" /> : <path d="M3 6h14M3 10h14M3 14h14" />}
        </svg>
      </button>
      {/* 열릴 때 위에서 4px 내려오며 200ms, 닫힐 때 150ms */}
      <nav
        aria-hidden={!open}
        inert={!open}
        className={`absolute inset-x-0 top-16 origin-top border-b border-line-soft bg-white px-5 pb-4 shadow-float transition-[opacity,transform,visibility] ease-out ${
          open
            ? "visible translate-y-0 opacity-100 duration-200"
            : "invisible -translate-y-1 opacity-0 duration-150"
        }`}
      >
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            onClick={() => setOpen(false)}
            className={`flex h-12 items-center border-b border-line-soft text-base last:border-b-0 ${l.href.startsWith("/admin") ? "font-semibold text-brand-700" : "text-ink"}`}
          >
            {l.label}
          </Link>
        ))}
        {signedIn && (
          <LogoutButton className="mt-1 h-12 w-full justify-start gap-2 px-0 text-base text-body" />
        )}
      </nav>
    </div>
  );
}
