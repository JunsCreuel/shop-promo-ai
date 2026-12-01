import type { Metadata } from "next";
import { StudioShell } from "@/components/layout/StudioShell";
import CardNewsLoader from "@/components/card-news/CardNewsLoader";
import CardNewsMaker from "@/components/card-news/CardNewsMaker";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { getProfile } from "@/lib/profile/store";

// 손님 화면 이름 = 카드뉴스 (2026-11-28 대표 "카드뉴스랑 같은 거야, 하나로" → 2026-12-01 대표 "카드뉴스가 더 맞아") — 경로 /create/cards · id cards 는 그대로
export const metadata: Metadata = { title: "카드뉴스" };

/**
 * 인스타 카드뉴스 ( /create/cards ). 로그인해야 들어온다 (proxy.ts).
 * 관리자 = 정보형 새 엔진(CardNewsMaker, 2026-12-01 대표 "인스타 카드뉴스는 정보성 공유글" · "다음 차례 쭉 진행해").
 * 그 밖 = 예전 화면 그대로 (CARDS_OPEN 닫힘 — 손님에게 열 때 새 화면으로 바꾸고 그림을 /api/auto/full 로).
 */
export default async function CardsPage({ searchParams }: PageProps<"/create/cards">) {
  const { d, q, go } = await searchParams;
  const user = await getSessionUser();
  const admin = user?.role === "manager";
  const [credits, profile] = await Promise.all([user ? getCreditStatus(user).catch(() => null) : null, admin && user ? getProfile(user.uid).catch(() => null) : null]);
  return (
    <StudioShell admin={admin} owner={user?.uid}>
      {admin && typeof d !== "string" ? (
        <CardNewsMaker initialShop={profile?.name ?? ""} initialTopic={typeof q === "string" ? q.slice(0, 60) : ""} />
      ) : (
        <CardNewsLoader initialCredits={credits} initialDesignId={typeof d === "string" ? d.slice(0, 40) : null} initialText={typeof q === "string" ? q.slice(0, 1600) : ""} autoGo={go === "1"} />
      )}
    </StudioShell>
  );
}
