import type { Metadata } from "next";
import { AppHeader } from "@/components/layout/AppHeader";
import CardNewsLoader from "@/components/card-news/CardNewsLoader";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";

export const metadata: Metadata = { title: "카드뉴스" };

/** 인스타 카드뉴스 자동 제작 ( /create/cards ). 로그인해야 들어온다 (proxy.ts). 스탠다드·프로 전용 (서버가 다시 확인) */
export default async function CardsPage({ searchParams }: PageProps<"/create/cards">) {
  const { d, q, go } = await searchParams;
  const user = await getSessionUser();
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  return (
    <div className="min-h-screen bg-white text-ink">
      <AppHeader
        links={[
          { href: "/create", label: "배너 만들기" },
          { href: "/designs", label: "내 디자인" },
        ]}
      />
      <div className="mx-auto max-w-[800px] px-5 pb-6 pt-12 text-center">
        <h1 className="text-xl font-bold md:text-2xl">인스타 카드뉴스</h1>
      </div>
      <CardNewsLoader initialCredits={credits} initialDesignId={typeof d === "string" ? d.slice(0, 40) : null} initialText={typeof q === "string" ? q.slice(0, 1600) : ""} autoGo={go === "1"} />
    </div>
  );
}
