"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { HOME_HREF } from "@/config/site";
import { Icon } from "@/components/ui/Icon";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { AppHeader } from "./AppHeader";
import { RESUME_HREF, useOrderDraftName } from "@/components/auto-banner/ResumeDraft";

type IconName = ComponentProps<typeof Icon>["name"];
type NavItem = { href: string; label: string; icon: IconName; accent?: boolean };

/**
 * 손님 메뉴 = 지금 실제로 쓸 수 있는 것만 (2026-11-20 사용자 "구현한 단계의 버튼만 나타내자"):
 * 카드뉴스(예전 방식, 새 엔진으로 다시 만들면 되살림) · 블로그 글(범위 밖 P-011) · 정보형 X배너(기법 미적용) · 직접 만들기(빈 편집기)는 메뉴에서만 뺌 — 화면은 주소로 그대로 열림.
 */
const NAV: NavItem[] = [
  { href: "/create", label: "홍보물 만들기", icon: "plus" },
  { href: "/designs", label: "내 디자인", icon: "image" },
  // 수정 모드 입구 W3 (P-016 구조 4, 2026-11-28 대표 승인: 왼쪽 메뉴 탭 + 디자인 화면 [수정하기] 둘 다)
  { href: "/designs/edit", label: "디자인 수정", icon: "edit" },
];

/** 내 정보 (2026-11-19 사용자 지시 "마이페이지에서 로그아웃") — PC 는 왼쪽 아래, 휴대폰은 메뉴 맨 끝 */
// 2026-11-20 사용자 "마이페이지에 내 디자인 — 바로바로 작업물 확인" → 이름을 마이페이지로, 그 화면 맨 위에 최근 작업
const ME: NavItem = { href: "/me", label: "마이페이지", icon: "users" };
/** 로그인 전 /create 에서 마이페이지 자리 (돌아오면 만들기 화면, 적은 초안은 탭에 남음) */
const LOGIN: NavItem = { href: "/login?next=%2Fcreate", label: "로그인", icon: "users" };
/** 요금제 · 자주 묻는 질문 (2026-11-25 P-001 #8: 휴대폰 메뉴에서 갈 길이 없었음, PC 는 요금제만 있었음) */
const HELP_LINKS: NavItem[] = [
  { href: "/pricing", label: "요금제", icon: "store" },
  { href: "/help", label: "자주 묻는 질문", icon: "info" },
];

/**
 * 만들기 화면 틀 (수노 작업 화면처럼, 2026-10-24 사용자 지시).
 * 태블릿·PC(md 이상) = 왼쪽 메뉴 막대 + 오른쪽 작업 칸(화면 높이에 고정, 칸마다 따로 스크롤).
 * 휴대폰·태블릿 = 위 머리줄(메뉴 버튼) + 아래로 이어지는 한 줄.
 */
export function StudioShell({ admin = false, signedIn = true, owner, children }: { admin?: boolean; /** 로그인 전 /create (P-013 ①): 마이페이지·로그아웃 자리에 로그인 */ signedIn?: boolean; /** 로그인한 계정: 이 기기에 적던 주문서가 있으면 휴대폰 메뉴 맨 위에 "이어서 만들기" (P-013 ②) */ owner?: string; children: ReactNode }) {
  const path = usePathname();
  const me = signedIn ? ME : LOGIN;
  const resume: NavItem[] = useOrderDraftName(owner) !== null ? [{ href: RESUME_HREF, label: "이어서 만들기", icon: "plus" }] : [];
  const items: NavItem[] = [
    ...NAV,
    ...(admin
      ? [
          { href: "/admin/stats", label: "관리", icon: "chart" as IconName, accent: true },
          { href: "/?home=1", label: "첫 화면 수정", icon: "home" as IconName, accent: true },
        ]
      : []),
  ];
  return (
    <div className="min-h-screen bg-white text-ink md:flex md:h-screen md:overflow-hidden">
      <div className="md:hidden">
        <AppHeader links={[...resume, ...items, me, ...HELP_LINKS].filter((l) => l.href !== path)} logout={signedIn} />
      </div>
      <aside className="hidden w-56 shrink-0 flex-col border-r border-line-soft bg-white px-3 py-5 md:flex">
        <Link href={HOME_HREF} className="px-3 font-display text-lg font-bold" aria-label="PROMO 첫 화면">
          <Logo />
        </Link>
        <nav className="mt-8 flex flex-col gap-0.5">
          {items.map((l) => {
            const on = l.href === path;
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={`flex h-11 items-center gap-3 rounded-btn px-3 text-sm transition-colors ${on ? "bg-subtle font-semibold text-ink" : l.accent ? "font-semibold text-brand-700 hover:bg-brand-50" : "text-body hover:bg-subtle hover:text-ink"}`}
              >
                <Icon name={l.icon} className="h-[18px] w-[18px]" />
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-0.5 border-t border-line-soft pt-3">
          <Link href={me.href} aria-current={path === me.href ? "page" : undefined} className={`flex h-11 items-center gap-3 rounded-btn px-3 text-sm ${path === me.href ? "bg-subtle font-semibold text-ink" : "text-body hover:bg-subtle hover:text-ink"}`}>
            <Icon name={me.icon} className="h-[18px] w-[18px]" />
            {me.label}
          </Link>
          {HELP_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="flex h-11 items-center gap-3 rounded-btn px-3 text-sm text-body hover:bg-subtle hover:text-ink">
              <Icon name={l.icon} className="h-[18px] w-[18px]" />
              {l.label}
            </Link>
          ))}
          {signedIn && <LogoutButton className="h-11 justify-start gap-3 px-3" />}
        </div>
      </aside>
      <main className="min-w-0 flex-1 md:overflow-y-auto lg:overflow-hidden">{children}</main>
    </div>
  );
}
