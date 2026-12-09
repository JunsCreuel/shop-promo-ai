"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { NavItem } from "@/config/nav";
import { cn } from "@/lib/utils/cn";
import { Icon } from "@/components/ui/Icon";

/** 지금 경로가 이 메뉴에 속하는지 (홈처럼 하위가 없는 메뉴는 정확히 같을 때만) */
function isActive(pathname: string, href: string, exact: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

/** 큰 화면 왼쪽 메뉴 */
export function SideNav({ items, exactHrefs = [] }: { items: NavItem[]; exactHrefs?: string[] }) {
  const pathname = usePathname();
  return (
    <nav className="space-y-0.5">
      {items.map((item) => {
        const active = isActive(pathname, item.href, exactHrefs.includes(item.href));
        return (
          <div key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition-colors",
                active ? "bg-brand-50 text-brand-800" : "text-ink/80 hover:bg-subtle",
              )}
            >
              <Icon name={item.icon} className="h-5 w-5" />
              {item.label}
              <Count n={item.count} />
            </Link>
            {item.children && active && (
              <div className="mt-0.5 mb-1 ml-10 space-y-0.5">
                {item.children.map((child) => (
                  <Link
                    key={child.href}
                    href={child.href}
                    aria-current={pathname === child.href ? "page" : undefined}
                    className={cn(
                      "block rounded-lg px-2 py-1.5 text-sm",
                      pathname === child.href ? "font-semibold text-brand-800" : "text-muted hover:text-ink",
                    )}
                  >
                    {child.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

/** 휴대폰 아래쪽 고정 메뉴 (mobile: true 인 메뉴만, 최대 5개) */
export function BottomNav({ items, exactHrefs = [] }: { items: NavItem[]; exactHrefs?: string[] }) {
  const pathname = usePathname();
  const mobileItems = items.filter((i) => i.mobile).slice(0, 5);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="mx-auto flex max-w-lg">
        {mobileItems.map((item) => {
          const active = isActive(pathname, item.href, exactHrefs.includes(item.href));
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold",
                  active ? "text-brand-700" : "text-muted",
                )}
              >
                <Icon name={item.icon} className="h-6 w-6" />
                {item.shortLabel ?? item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** 휴대폰 위쪽 "메뉴" 버튼을 누르면 펼쳐지는 전체 메뉴 (아래 메뉴에 없는 것까지) */
export function MenuSheet({ items, extra }: { items: NavItem[]; extra?: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <div className="relative md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center rounded-lg px-2 py-1.5 text-muted hover:bg-subtle"
      >
        <Icon name={open ? "x" : "menu"} className="h-5 w-5" />
        <span className="sr-only">전체 메뉴</span>
      </button>
      {open && (
        <>
          {/* 바깥을 누르면 닫힘 */}
          <button type="button" aria-label="메뉴 닫기" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-line bg-surface p-2 shadow-lg">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px]",
                  pathname === item.href ? "bg-brand-50 font-semibold text-brand-800" : "text-ink hover:bg-subtle",
                )}
              >
                <Icon name={item.icon} className="h-5 w-5" />
                {item.label}
              </Link>
            ))}
            {extra && <div className="mt-1 border-t border-line pt-1">{extra}</div>}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * 휴대폰 위쪽 가로 메뉴 (md 이상에서는 숨김): 관리자 화면 메뉴가 PC 왼쪽 막대에만 있어 휴대폰에서 시험 화면 등을 열 수 없던 것 (2026-11-20 사용자 지적).
 * 넘치면 옆으로 넘겨 본다.
 */
export function ScrollNav({ items, exactHrefs = [] }: { items: NavItem[]; exactHrefs?: string[] }) {
  const pathname = usePathname();
  return (
    <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2 md:hidden" aria-label="관리자 메뉴">
      {items.map((item) => {
        const active = isActive(pathname, item.href, exactHrefs.includes(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap", active ? "border-brand-200 bg-brand-50 font-semibold text-brand-800" : "border-line-soft text-body")}
          >
            <Icon name={item.icon} className="h-4 w-4" />
            {item.label}
            <Count n={item.count} />
          </Link>
        );
      })}
    </nav>
  );
}

/** 메뉴 옆 처리할 것 숫자 */
function Count({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1.5 text-xs font-bold text-white" aria-label={`${n}건`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}
