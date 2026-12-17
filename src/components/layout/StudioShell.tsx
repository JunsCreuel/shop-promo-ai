"use client";

import { CloseMark } from "@/components/ui/CloseMark";
import { StudioColumn } from "@/components/studio/bridge";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { CONSULT_HREF, CONSULT_LABEL, HOME_HREF } from "@/config/site";
import { MAKER_OPEN } from "@/lib/site/areas";
import { Icon } from "@/components/ui/Icon";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { RESUME_HREF, useOrderDraftName } from "@/components/auto-banner/ResumeDraft";

type IconName = ComponentProps<typeof Icon>["name"];
type NavItem = { href: string; label: string; icon: IconName; count?: number };

/**
 * 손님 메뉴 = 아이콘 띠 다섯 (P-020 C, 2026-11-28 대표 문서 4 "왼쪽 메뉴는 아이콘에 작은 글자를 단 좁은 띠" · 팀장 결정 "만들기 · 내 디자인 · 디자인 수정 · 요금제 · 더보기").
 * 디자인 수정 = 수정 모드 입구 W3 (P-016 구조 4, 2026-11-28 대표 "따로 두라"). 그 밖(마이페이지 · 자주 묻는 질문 · 이어서 만들기 · 로그아웃)은 더보기 안.
 * 예전부터 메뉴에서만 뺀 화면(카드뉴스 · 블로그 글 · 직접 만들기)은 주소로 그대로 열림 (2026-11-20 사용자 "구현한 단계의 버튼만").
 */
const NAV: NavItem[] = [
  { href: "/create", label: "만들기", icon: "plus" },
  { href: "/designs", label: "내 디자인", icon: "image" },
  { href: "/designs/edit", label: "디자인 수정", icon: "edit" },
];
/** 만들기 도구는 관리자만 (lib/site/areas.ts MAKER_OPEN). 손님 메뉴 = 내 디자인 · 무료 체험 신청 */
const CONSULT: NavItem = { href: CONSULT_HREF, label: CONSULT_LABEL, icon: "message" };
const navOf = (admin: boolean): NavItem[] => (admin || MAKER_OPEN ? [...NAV, CONSULT] : [...NAV.filter((n) => n.href === "/designs"), CONSULT]);
/** 관리자 메뉴는 손님 메뉴와 따로 묶고 회색 (P-020 C, 대표 문서 5 "주황이 들어간 관리자 메뉴 글자는 회색으로") */
const REQUESTS: NavItem = { href: "/admin/app-requests", label: "앱 요청", icon: "message" };
const ADMIN: NavItem[] = [
  { href: "/admin/stats", label: "관리", icon: "chart" },
  { href: "/?home=1", label: "첫 화면 수정", icon: "home" },
];
/** 마이페이지 (2026-11-20 사용자 "마이페이지에서 로그아웃" · "마이페이지에 내 디자인") / 로그인 전 /create 에서는 로그인 (돌아오면 만들기 화면, 적은 초안은 탭에 남음) */
const ME: NavItem = { href: "/me", label: "마이페이지", icon: "users" };
const LOGIN: NavItem = { href: "/login?next=%2Fcreate", label: "로그인", icon: "users" };
const HELP: NavItem = { href: "/help", label: "자주 묻는 질문", icon: "info" };

/** 지금 화면이 그 메뉴인가: 내 디자인(/designs · /designs/{id}) 과 디자인 수정(/designs/edit · /designs/{id}/edit) 을 가른다 */
function activeOf(path: string, href: string): boolean {
  const edit = path === "/designs/edit" || /^\/designs\/[^/]+\/edit$/.test(path);
  if (href === "/designs/edit") return edit;
  if (href === "/designs") return !edit && (path === "/designs" || path.startsWith("/designs/"));
  return path === href || path.startsWith(`${href}/`);
}

/** 휴대폰에서 글 칸을 누르면 자판이 올라와 아래 탭이 입력창을 가린다 → 적는 동안 아래 탭을 숨김 */
function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    let t = 0;
    const isField = (el: EventTarget | null) => el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && !["checkbox", "radio", "file", "button", "submit", "range", "color"].includes(el.type)) || (el instanceof HTMLElement && el.isContentEditable);
    const on = (e: FocusEvent) => {
      if (!isField(e.target)) return;
      window.clearTimeout(t);
      setTyping(true);
    };
    // 칸에서 칸으로 옮길 때 깜빡이지 않게, 누르는 버튼이 손을 떼기 전에 밀려나지 않게 잠깐 기다림
    const off = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => setTyping(isField(document.activeElement)), 300);
    };
    document.addEventListener("focusin", on);
    document.addEventListener("focusout", off);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("focusin", on);
      document.removeEventListener("focusout", off);
    };
  }, []);
  return typing;
}

/**
 * 자판에 가린 높이 (2026-12-07 대표 휴대폰 시험: 시안을 보려고 위로 올리면 자판만 떠 있고 입력창은 안 따라와 무엇을 적는지 안 보였음).
 * 휴대폰 브라우저는 자판이 떠도 화면 바닥(fixed · sticky 의 기준)을 자판 뒤에 둔다 → 보이는 칸(visualViewport) 바닥과의 차이만큼
 * --tabbar 를 올려, 바닥에 붙는 입력창 · 다운로드 띠가 스크롤해도 늘 자판 바로 위에 있게 한다. 적는 동안만, 넓은 화면은 0.
 */
function useKeyboardInset(typing: boolean): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!typing || !vv) return;
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const gap = Math.round(window.innerHeight - vv.height - vv.offsetTop);
        // 주소 막대가 줄고 느는 정도(수십 px)는 자판이 아님
        setInset(gap > 80 ? gap : 0);
      });
    };
    measure();
    vv.addEventListener("resize", measure);
    vv.addEventListener("scroll", measure);
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener("resize", measure);
      vv.removeEventListener("scroll", measure);
    };
  }, [typing]);
  // 다 적고 나면 원래 자리 (지난 값이 남아 있어도 쓰지 않음)
  return typing ? inset : 0;
}

/**
 * 만들기 화면 틀 (2026-10-24 사용자 지시 "수노 작업 화면처럼" → P-020 C 아이콘 띠).
 * PC·태블릿(md 이상) = 왼쪽 좁은 아이콘 띠(폭 88) + 오른쪽 작업 칸(화면 높이에 고정, 칸마다 따로 스크롤). 더보기는 띠 옆에 펼침 목록, 관리자 메뉴는 아래에 따로.
 * 휴대폰 = 위 로고 띠 + 화면 아래 같은 다섯 탭 (더보기 = 아래 판). 아래 탭 높이는 CSS 변수 --tabbar 로 내려 보내 화면 바닥에 붙는 띠가 그 위에 앉는다.
 * 수정 화면(/designs/{id}/edit)은 자기 아래 도구 줄이 있어 아래 탭 없이, 글 칸에 적는 동안에도 숨김.
 */
export function StudioShell({ admin = false, signedIn = true, owner, requests = 0, bare = false, children }: { admin?: boolean; /** 관리자: 새로 온 앱 요청 건수 */ requests?: number; /** 윈도우 프로그램 안: 프로그램이 위 막대와 길을 맡아 메뉴를 그리지 않음 */ bare?: boolean; /** 로그인 전 /create (P-013 ①): 마이페이지·로그아웃 자리에 로그인 */ signedIn?: boolean; /** 로그인한 계정: 이 기기에 적던 주문서가 있으면 더보기 맨 위에 "이어서 만들기" (P-013 ②) */ owner?: string; children: ReactNode }) {
  const path = usePathname() ?? "";
  const nav = navOf(admin);
  const me = signedIn ? ME : LOGIN;
  const resume = useOrderDraftName(owner) !== null && (admin || MAKER_OPEN);
  const typing = useTyping();
  const editor = /^\/designs\/[^/]+\/edit$/.test(path);
  const tabs = !editor && !typing;
  const keyboard = useKeyboardInset(typing);
  const [more, setMore] = useState(false);
  const adminItems: NavItem[] = [{ ...REQUESTS, count: requests }, ...ADMIN];
  const moreItems: NavItem[] = [...(resume ? [{ href: RESUME_HREF, label: "이어서 작업", icon: "plus" as IconName }] : []), me, HELP];

  if (bare)
    return (
      <div className="flex h-screen overflow-hidden bg-white text-ink [--tabbar:0px]">
        <StudioColumn />
        <main className="min-w-0 flex-1 overflow-y-auto lg:overflow-hidden">{children}</main>
      </div>
    );

  return (
    <div
      className={`min-h-screen bg-white text-ink md:flex md:h-screen md:overflow-hidden md:[--tabbar:0px] ${tabs ? "[--tabbar:calc(3.5rem+env(safe-area-inset-bottom))]" : "[--tabbar:0px]"}`}
      style={keyboard ? ({ "--tabbar": `${keyboard}px` } as CSSProperties) : undefined}
    >
      {/* 휴대폰 위 로고 띠 (메뉴는 아래 탭) */}
      <header className="flex h-16 items-center border-b border-line-soft bg-white px-5 md:hidden">
        <Link href={HOME_HREF} className="font-display text-lg font-bold" aria-label="PROMO 첫 화면">
          <Logo />
        </Link>
      </header>

      {/* PC 왼쪽 아이콘 띠 */}
      <aside className="relative hidden w-[88px] shrink-0 flex-col items-center border-r border-line-soft bg-white py-5 md:flex">
        <Link href={HOME_HREF} className="flex h-10 items-center font-display text-sm font-bold" aria-label="PROMO 첫 화면">
          <Logo />
        </Link>
        <nav aria-label="메뉴" className="mt-6 flex w-full flex-col gap-1 px-2">
          {nav.map((l) => (
            <RailLink key={l.href} item={l} on={activeOf(path, l.href)} />
          ))}
          <MoreButton open={more} onToggle={() => setMore((v) => !v)} onClose={() => setMore(false)} items={moreItems} path={path} signedIn={signedIn} />
        </nav>
        {admin && (
          <nav aria-label="관리자 메뉴" className="mt-auto flex w-full flex-col gap-1 border-t border-line-soft px-2 pt-4">
            {adminItems.map((l) => (
              <RailLink key={l.href} item={l} on={l.href === path} />
            ))}
          </nav>
        )}
      </aside>

      <main className="min-w-0 flex-1 pb-(--tabbar) md:overflow-y-auto md:pb-0 lg:overflow-hidden">{children}</main>

      {/* 휴대폰 아래 탭 (같은 다섯) */}
      {tabs && (
        <nav aria-label="메뉴" className="fixed inset-x-0 bottom-0 z-30 border-t border-line-soft bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
          <ul className="grid h-14 auto-cols-fr grid-flow-col">
            {nav.map((l) => {
              const on = activeOf(path, l.href);
              return (
                <li key={l.href}>
                  <Link href={l.href} aria-current={on ? "page" : undefined} className={`flex h-full flex-col items-center justify-center gap-1 text-xs ${on ? "font-semibold text-brand-700" : "text-muted"}`}>
                    <Icon name={l.icon} className="h-[22px] w-[22px]" />
                    {l.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={`flex h-full w-full flex-col items-center justify-center gap-1 text-xs ${moreItems.some((x) => x.href === path) ? "font-semibold text-brand-700" : "text-muted"}`}>
                <Icon name="menu" className="h-[22px] w-[22px]" />
                더보기
              </button>
            </li>
          </ul>
        </nav>
      )}
      {more && <MoreSheet items={moreItems} adminItems={adminItems} admin={admin} signedIn={signedIn} path={path} onClose={() => setMore(false)} />}
    </div>
  );
}

/** 새로 온 건수 */
function NewCount({ n }: { n: number }) {
  return <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1.5 text-xs font-bold text-white">{n}</span>;
}

/** 띠 한 칸: 아이콘 22 위 · 이름 12 아래 (DESIGN.md 6 "아이콘 띠"). 지금 화면은 아이콘 칸 brand-50 + 아이콘 · 이름 brand-700 (P-020 D, 고른 상태 작은 표시) */
function RailLink({ item, on }: { item: NavItem; on: boolean }) {
  return (
    <Link href={item.href} aria-current={on ? "page" : undefined} className="group flex flex-col items-center gap-1 rounded-btn py-1.5 text-center">
      <span className={`relative flex h-9 w-12 items-center justify-center rounded-btn transition-colors duration-200 ease-out ${on ? "bg-brand-50 text-brand-700" : "text-body group-hover:bg-subtle group-hover:text-ink"}`}>
        <Icon name={item.icon} className="h-[22px] w-[22px]" />
        {item.count ? <span className="absolute right-0 top-0"><NewCount n={item.count} /></span> : null}
      </span>
      <span className={`break-keep text-xs leading-snug ${on ? "font-semibold text-brand-700" : "text-muted group-hover:text-ink"}`}>{item.label}</span>
    </Link>
  );
}

/** PC 더보기: 띠 오른쪽에 펼침 목록 (바깥을 누르거나 Esc 로 닫힘). 휴대폰은 MoreSheet (아래 판) — 휴대폰에서는 이 버튼이 숨어 있음 */
function MoreButton({ open, onToggle, onClose, items, path, signedIn }: { open: boolean; onToggle: () => void; onClose: () => void; items: NavItem[]; path: string; signedIn: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && onClose();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, onClose]);
  const on = items.some((x) => x.href === path);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={onToggle} aria-expanded={open} className="group flex w-full flex-col items-center gap-1 rounded-btn py-1.5">
        <span className={`flex h-9 w-12 items-center justify-center rounded-btn transition-colors duration-200 ease-out ${on ? "bg-brand-50 text-brand-700" : open ? "bg-subtle text-ink" : "text-body group-hover:bg-subtle group-hover:text-ink"}`}>
          <Icon name="menu" className="h-[22px] w-[22px]" />
        </span>
        <span className={`text-xs leading-snug ${on ? "font-semibold text-brand-700" : "text-muted group-hover:text-ink"}`}>더보기</span>
      </button>
      {open && (
        <div className="absolute left-full top-0 z-40 ml-3 w-56 rounded-card border border-line-soft bg-white p-2 shadow-float">
          {items.map((l) => (
            <Link key={l.href} href={l.href} onClick={onClose} aria-current={l.href === path ? "page" : undefined} className={`flex h-11 items-center gap-3 rounded-btn px-3 text-sm ${l.href === path ? "bg-subtle font-semibold text-ink" : "text-body hover:bg-subtle hover:text-ink"}`}>
              <Icon name={l.icon} className="h-[18px] w-[18px]" />
              {l.label}
            </Link>
          ))}
          {signedIn && <LogoutButton className="h-11 w-full justify-start gap-3 px-3" />}
        </div>
      )}
    </div>
  );
}

/** 휴대폰 더보기 = 아래 판 (내용만큼 높이, Esc · 바깥 누르기로 닫힘). 관리자 메뉴는 "관리자" 묶음으로 따로 */
function MoreSheet({ items, adminItems, admin, signedIn, path, onClose }: { items: NavItem[]; adminItems: NavItem[]; admin: boolean; signedIn: boolean; path: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    // PC 에서는 띠 옆 목록을 쓰므로 판을 열지 않는다
    if (d && !d.open && !window.matchMedia("(min-width: 768px)").matches) d.showModal();
  }, []);
  const row = (l: NavItem) => (
    <Link key={l.href} href={l.href} onClick={onClose} aria-current={l.href === path ? "page" : undefined} className={`flex h-12 items-center gap-3 rounded-btn px-3 text-base ${l.href === path ? "font-semibold text-ink" : "text-ink"} hover:bg-subtle`}>
      <Icon name={l.icon} className="h-5 w-5 text-body" />
      {l.label}
      {l.count ? <NewCount n={l.count} /> : null}
    </Link>
  );
  return (
    <dialog
      ref={ref}
      aria-label="더보기"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="bottom-0 top-auto m-0 mt-auto h-auto max-h-[80dvh] w-full max-w-none rounded-t-panel bg-white p-0 text-ink backdrop:bg-ink/40 md:hidden"
    >
      <div className="flex h-16 items-center justify-between border-b border-line-soft px-5">
        <h2 className="text-lg font-bold">더보기</h2>
        <button type="button" onClick={onClose} aria-label="닫기" className="press -mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink hover:text-body">
          <CloseMark size={30} />
        </button>
      </div>
      <div className="px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        {items.map(row)}
        {admin && (
          <div className="mt-2 border-t border-line-soft pt-2">
            <p className="px-3 py-2 text-sm text-muted">관리자</p>
            {adminItems.map(row)}
          </div>
        )}
        {signedIn && (
          <div className="mt-2 border-t border-line-soft pt-2">
            <LogoutButton className="h-12 w-full justify-start gap-3 px-3 text-base" />
          </div>
        )}
      </div>
    </dialog>
  );
}
