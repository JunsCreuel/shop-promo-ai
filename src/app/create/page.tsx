import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import AutoLoader from "@/components/auto-banner/AutoLoader";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { getSiteContent } from "@/lib/content/store";
import { SiteTextProvider } from "@/components/content/SiteText";

export const metadata: Metadata = { title: "배너 자동 제작" };

/** 배너 자동 제작 ( /create ). 입력창 하나 + 조건 설정. 로그인해야 들어온다 (proxy.ts) */
export default async function CreatePage({ searchParams }: PageProps<"/create">) {
  const { name, d } = await searchParams;
  // 관리자(매니저) 계정에만 관리 탭을 보여 준다. 실제 권한은 /admin 쪽에서 다시 확인한다
  const user = await getSessionUser();
  const isAdmin = user?.role === "manager";
  // 남은 크레딧 (처음이면 무료 체험 크레딧으로 만든다). Firestore 가 안 되면 숫자만 빼고 화면은 연다
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  // 관리자 화면에서 고친 예시 문장
  const content = await getSiteContent();
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-line-soft">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href="/" className="whitespace-nowrap font-display text-lg font-bold"><Logo /></Link>
          <div className="flex items-center gap-1">
            <Link href="/create/cards" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
              카드뉴스
            </Link>
            <Link href="/create/templates" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
              정보형 X배너
            </Link>
            <Link href="/designs" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
              내 디자인
            </Link>
            <Link href="/banner" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
              직접 만들기
            </Link>
            {isAdmin && (
              <Link href="/admin" className="inline-flex h-11 items-center rounded-btn px-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
                관리
              </Link>
            )}
            <LogoutButton className="h-11 px-3" />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[800px] px-5 pb-6 pt-12 text-center">
        <h1 className="text-xl font-bold md:text-2xl">배너 자동 제작</h1>
      </div>
      <SiteTextProvider texts={{}} lists={content.lists} admin={false}>
        <AutoLoader initialName={typeof name === "string" ? name.slice(0, 40) : ""} initialCredits={credits} initialDesignId={typeof d === "string" ? d.slice(0, 40) : null} />
      </SiteTextProvider>
    </div>
  );
}
