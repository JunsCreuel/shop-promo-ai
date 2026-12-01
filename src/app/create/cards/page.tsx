import type { Metadata } from "next";
import { StudioShell } from "@/components/layout/StudioShell";
import CardNewsLoader from "@/components/card-news/CardNewsLoader";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";

// 손님 화면 이름 = 카드뉴스 (2026-11-28 대표 "카드뉴스랑 같은 거야, 하나로" → 2026-12-01 대표 "카드뉴스가 더 맞아") — 경로 /create/cards · id cards 는 그대로
export const metadata: Metadata = { title: "카드뉴스" };

/** 인스타 카드뉴스 자동 제작 ( /create/cards ). 로그인해야 들어온다 (proxy.ts). 유료 요금제 전용 (서버가 다시 확인, lib/credits/plans.ts perks) */
export default async function CardsPage({ searchParams }: PageProps<"/create/cards">) {
  const { d, q, go } = await searchParams;
  const user = await getSessionUser();
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  return (
    <StudioShell admin={user?.role === "manager"} owner={user?.uid}>
      <CardNewsLoader initialCredits={credits} initialDesignId={typeof d === "string" ? d.slice(0, 40) : null} initialText={typeof q === "string" ? q.slice(0, 1600) : ""} autoGo={go === "1"} />
    </StudioShell>
  );
}
