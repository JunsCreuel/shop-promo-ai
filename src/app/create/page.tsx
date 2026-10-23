import type { Metadata } from "next";
import { AppHeader } from "@/components/layout/AppHeader";
import AutoLoader from "@/components/auto-banner/AutoLoader";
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
      <AppHeader
        links={[
          { href: "/create/cards", label: "카드뉴스" },
          { href: "/create/templates", label: "정보형 X배너" },
          { href: "/designs", label: "내 디자인" },
          { href: "/banner", label: "직접 만들기" },
          ...(isAdmin ? [{ href: "/admin", label: "관리", accent: true }] : []),
        ]}
      />
      <div className="mx-auto max-w-[800px] px-5 pb-6 pt-12 text-center">
        <h1 className="text-xl font-bold md:text-2xl">배너 자동 제작</h1>
      </div>
      <SiteTextProvider texts={{}} lists={content.lists} admin={false}>
        <AutoLoader initialName={typeof name === "string" ? name.slice(0, 40) : ""} initialCredits={credits} initialDesignId={typeof d === "string" ? d.slice(0, 40) : null} />
      </SiteTextProvider>
    </div>
  );
}
