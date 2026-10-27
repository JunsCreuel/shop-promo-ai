import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOnboarding } from "@/lib/onboarding/store";
import { StudioShell } from "@/components/layout/StudioShell";
import AutoLoader from "@/components/auto-banner/AutoLoader";
import { getSessionUser } from "@/lib/auth/session";
import { getCreditStatus } from "@/lib/credits/credits";
import { getSiteContent } from "@/lib/content/store";
import { SiteTextProvider } from "@/components/content/SiteText";

export const metadata: Metadata = { title: "배너 자동 제작" };

/** 배너 자동 제작 ( /create ). 수노 같은 작업 화면 (왼쪽 메뉴 · 만들기 칸 · 결과와 최근 작업). 로그인해야 들어온다 (proxy.ts) */
export default async function CreatePage({ searchParams }: PageProps<"/create">) {
  const { name, d } = await searchParams;
  // 관리자(매니저) 계정에만 관리 탭을 보여 준다. 실제 권한은 /admin 쪽에서 다시 확인한다
  const user = await getSessionUser();
  const isAdmin = user?.role === "manager";
  // 남은 크레딧 (처음이면 무료 체험 크레딧으로 만든다). Firestore 가 안 되면 숫자만 빼고 화면은 연다
  // 처음 온 원장님은 가입 후 질문부터 (답이나 건너뛰기 기록이 있으면 넘어감). Firestore 가 안 되면 질문 없이 연다
  const profile = user && !isAdmin ? await getOnboarding(user.uid).catch(() => undefined) : undefined;
  if (user && !isAdmin && profile === null && !d) redirect("/create/welcome");
  const credits = user ? await getCreditStatus(user).catch(() => null) : null;
  // 관리자 화면에서 고친 예시 문장
  const content = await getSiteContent();
  return (
    <StudioShell admin={isAdmin}>
      <SiteTextProvider texts={{}} lists={content.lists} admin={false}>
        <AutoLoader initialName={typeof name === "string" ? name.slice(0, 40) : (profile?.shopName ?? "")} initialIndustry={profile?.industry ?? ""} initialCredits={credits} initialDesignId={typeof d === "string" ? d.slice(0, 40) : null} />
      </SiteTextProvider>
    </StudioShell>
  );
}
