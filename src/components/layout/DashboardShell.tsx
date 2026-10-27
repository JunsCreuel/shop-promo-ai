import Link from "next/link";
import type { ReactNode } from "react";
import { DASHBOARD_NAV } from "@/config/nav";
import { PLANS } from "@/config/plans";
import { HOME_HREF, SITE } from "@/config/site";
import { Logo } from "@/components/ui/Logo";
import type { DashboardContext } from "@/lib/auth/context";
import { SUBSCRIPTION_STATUS_LABELS } from "@/lib/types";
import type { QuotaSummary } from "@/lib/types/api";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Badge } from "@/components/ui/Badge";
import { ExitActingButton } from "./ActingShop";
import { BottomNav, MenuSheet, SideNav } from "./NavLinks";
import { QuotaSlot } from "./QuotaSlot";

/**
 * 원장님 대시보드 틀 (app/(dashboard)/layout.tsx 가 씀).
 * - 휴대폰: 위쪽 가게 이름 줄 + 아래쪽 고정 메뉴
 * - 큰 화면: 왼쪽 메뉴
 */
export function DashboardShell({
  ctx,
  quota,
  children,
}: {
  ctx: DashboardContext;
  quota: QuotaSummary | null;
  children: ReactNode;
}) {
  const { shop, subscription, actingAs } = ctx;
  const plan = shop ? PLANS[shop.plan] : null;
  const exact = ["/dashboard"];

  return (
    <div className="min-h-screen">
      {actingAs === "manager" && shop && (
        <div className="flex items-center justify-between gap-3 bg-brand-800 px-4 py-2 text-sm text-white">
          <span className="min-w-0 truncate">
            매니저 모드 · <strong>{shop.name || "이름 없는 가게"}</strong> 을(를) 대신 보고 있어요
          </span>
          <ExitActingButton />
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href={HOME_HREF} className="shrink-0 font-display text-lg font-bold" aria-label="PROMO 첫 화면">
            <Logo />
          </Link>
          <div className="mr-auto min-w-0">
            <Link href="/dashboard" className="block truncate text-[17px] font-bold text-ink" data-testid="shell-shop-name">
              {shop?.name || "가게 정보를 입력해 주세요"}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {plan && <Badge tone="brand">{plan.name}</Badge>}
              {shop && (
                <Badge tone={shop.status === "published" ? "success" : "neutral"}>
                  {shop.status === "published" ? "공개 중" : "비공개"}
                </Badge>
              )}
              {shop && !subscription && <Badge tone="warning">결제 전</Badge>}
              {subscription && subscription.status === "past_due" && (
                <Badge tone="danger">{SUBSCRIPTION_STATUS_LABELS.past_due}</Badge>
              )}
              <span className="hidden sm:inline">{shop && <QuotaSlot summary={quota} />}</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <span className="hidden text-xs text-muted md:inline">{SITE.name}</span>
            <span className="hidden md:inline-flex">
              <LogoutButton />
            </span>
            <MenuSheet items={DASHBOARD_NAV} extra={<LogoutButton className="w-full px-3 py-2.5" />} />
          </div>
        </div>
        {shop && (
          <div className="mx-auto max-w-6xl px-4 pb-2 sm:hidden">
            <QuotaSlot summary={quota} />
          </div>
        )}
      </header>

      <div className="mx-auto flex max-w-6xl gap-8 px-4">
        <aside className="sticky top-24 hidden h-fit w-56 shrink-0 py-6 md:block">
          <SideNav items={DASHBOARD_NAV} exactHrefs={exact} />
        </aside>
        <main className="min-w-0 flex-1 py-6 pb-28 md:pb-12">{children}</main>
      </div>

      <BottomNav items={DASHBOARD_NAV} exactHrefs={exact} />
    </div>
  );
}
