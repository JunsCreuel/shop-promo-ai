import Link from "next/link";
import type { ReactNode } from "react";
import { ADMIN_NAV } from "@/config/nav";
import { HOME_HREF } from "@/config/site";
import { Logo } from "@/components/ui/Logo";
import type { SessionUser } from "@/lib/types";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Badge } from "@/components/ui/Badge";
import { ScrollNav, SideNav } from "./NavLinks";

/** 매니저(관리자) 화면 틀 (app/(admin)/layout.tsx 가 씀) */
export function AdminShell({
  user,
  children,
  counts = {},
}: {
  user: SessionUser;
  children: ReactNode;
  /** 메뉴 옆 숫자 (주소 → 건수) */ counts?: Record<string, number>;
}) {
  const items = ADMIN_NAV.map((x) => (counts[x.href] ? { ...x, count: counts[x.href] } : x));
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href={HOME_HREF}
              className="font-display text-lg font-bold"
              aria-label="PROMO 첫 화면"
            >
              <Logo />
            </Link>
            <Link href="/admin">
              <Badge tone="brand">관리자</Badge>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/create"
              className="rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-subtle hover:text-ink"
            >
              홍보물 만들기
            </Link>
            <span className="hidden text-sm text-muted sm:inline">{user.name || user.email}</span>
            <LogoutButton className="whitespace-nowrap" />
          </div>
        </div>
        {/* 휴대폰: 관리자 메뉴를 머리줄 아래 가로로 (PC 는 왼쪽 막대) */}
        <div className="mx-auto max-w-6xl px-4">
          <ScrollNav items={items} exactHrefs={["/admin"]} />
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl gap-8 px-4">
        <aside className="sticky top-20 hidden h-fit w-52 shrink-0 py-6 md:block">
          <SideNav items={items} exactHrefs={["/admin"]} />
        </aside>
        <main className="min-w-0 flex-1 py-6 pb-12">{children}</main>
      </div>
    </div>
  );
}
