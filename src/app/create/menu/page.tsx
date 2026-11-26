import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudioShell } from "@/components/layout/StudioShell";
import { MenuBoard } from "@/components/menu-board/MenuBoard";
import { readMenuHandoff } from "@/components/menu-board/handoff";
import { MENU_OPEN } from "@/components/auto-banner/productRules";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";

export const metadata: Metadata = { title: "메뉴판" };

/** 메뉴판 ( /create/menu, 2026-11-21). 닫혀 있는 동안(MENU_OPEN false)은 관리자만, 손님은 주문서로 돌려보낸다 (서버 API 도 다시 막음) */
export default async function MenuBoardPage({ searchParams }: PageProps<"/create/menu">) {
  const [user, q] = await Promise.all([getSessionUser(), searchParams]);
  if (!MENU_OPEN && user?.role !== "manager") redirect("/create");
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  return (
    <StudioShell admin={user?.role === "manager"} owner={user?.uid}>
      {/* 주문서에서 왔으면 상호·업종·메뉴를 채워서 (2026-11-25 컨설팅 P0-2) */}
      <MenuBoard initialCredits={credits} initial={readMenuHandoff(q)} />
    </StudioShell>
  );
}
