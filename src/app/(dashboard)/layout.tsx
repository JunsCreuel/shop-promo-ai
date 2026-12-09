import type { ReactNode } from "react";
import { requireDashboardContext } from "@/lib/auth/context";
import { getQuotaSummary } from "@/lib/quota/summary";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { gatePage } from "@/lib/site/gate";

/**
 * /dashboard/** 공통 틀. 로그인 확인 + 지금 다루는 가게(원장님 본인 또는 매니저가 고른 가게)를 읽는다.
 * 각 화면(page.tsx)에서는 requireDashboardContext() / requireDashboardShop() 을 다시 불러 쓴다
 * (같은 요청 안에서는 캐시되어 한 번만 읽음).
 */
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await gatePage("staff");
  const ctx = await requireDashboardContext();
  const quota = ctx.shop ? await getQuotaSummary(ctx.shop) : null;
  return (
    <DashboardShell ctx={ctx} quota={quota}>
      {children}
    </DashboardShell>
  );
}
