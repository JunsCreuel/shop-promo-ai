import type { Metadata } from "next";
import { StudioShell } from "@/components/layout/StudioShell";
import CardNewsLoader from "@/components/card-news/CardNewsLoader";
import CardStudio, { type CardsMade } from "@/components/card-news/CardStudio";
import { openedOf } from "@/components/studio/made";
import { CARDS_OPEN } from "@/components/auto-banner/productRules";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { getDesign } from "@/lib/designs/designs";

// 손님 화면 이름 = 카드뉴스 (2026-11-28 대표 "카드뉴스랑 같은 거야, 하나로" → 2026-12-01 대표 "카드뉴스가 더 맞아") — 경로 /create/cards · id cards 는 그대로
export const metadata: Metadata = { title: "카드뉴스" };

/**
 * 인스타 카드뉴스 ( /create/cards ). 로그인해야 들어온다 (proxy.ts).
 * 대화로 만드는 화면(CardStudio, 2026-12-04 대표 "제목 내용 내용 내용 정해져 있는 느낌 · 소통하면서 원하는 내용을 인지해서", 같은 날 손님에게 엶).
 * 내 디자인에서 다시 여는 예전 세트(?d=)만 예전 화면.
 */
export default async function CardsPage({ searchParams }: PageProps<"/create/cards">) {
  const { d, q, go } = await searchParams;
  const user = await getSessionUser();
  const admin = user?.role === "manager";
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  const saved =
    user && typeof d === "string" ? await getDesign(user, d.slice(0, 40)).catch(() => null) : null;
  const opened = openedOf<CardsMade>(saved);
  return (
    <StudioShell admin={admin} owner={user?.uid}>
      {(opened || !saved) && (CARDS_OPEN || admin) ? (
        <CardStudio
          key={opened?.id}
          owner={user?.uid ?? ""}
          opened={opened}
          canDraw={admin}
          initialTopic={typeof q === "string" ? q.slice(0, 300) : ""}
        />
      ) : (
        <CardNewsLoader
          initialCredits={credits}
          initialDesignId={typeof d === "string" ? d.slice(0, 40) : null}
          initialText={typeof q === "string" ? q.slice(0, 1600) : ""}
          autoGo={go === "1"}
        />
      )}
    </StudioShell>
  );
}
