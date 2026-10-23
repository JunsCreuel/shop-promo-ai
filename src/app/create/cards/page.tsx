import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import CardNewsLoader from "@/components/card-news/CardNewsLoader";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";

export const metadata: Metadata = { title: "카드뉴스" };

/** 인스타 카드뉴스 자동 제작 ( /create/cards ). 로그인해야 들어온다 (proxy.ts). 스탠다드·프로 전용 (서버가 다시 확인) */
export default async function CardsPage({ searchParams }: PageProps<"/create/cards">) {
  const { d } = await searchParams;
  const user = await getSessionUser();
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-line-soft">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href="/" className="whitespace-nowrap font-display text-lg font-bold"><Logo /></Link>
          <div className="flex items-center gap-1">
            <Link href="/create" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
              배너 만들기
            </Link>
            <Link href="/designs" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
              내 디자인
            </Link>
            <LogoutButton className="h-11 px-3" />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[800px] px-5 pb-6 pt-12 text-center">
        <h1 className="text-xl font-bold md:text-2xl">인스타 카드뉴스</h1>
      </div>
      <CardNewsLoader initialCredits={credits} initialDesignId={typeof d === "string" ? d.slice(0, 40) : null} />
    </div>
  );
}
