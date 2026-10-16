import type { ReactNode } from "react";
import { LinkTabs, PageHeader } from "@/components/ui";
import { CONTENT_FEATURES } from "@/components/content/lib/gating";

/**
 * /dashboard/content/** 공통 틀 (모듈 E): 제목 + 탭.
 * 로그인·가게 확인은 (dashboard)/layout.tsx 와 각 화면의 requireDashboardShop() 이 한다.
 */
export default function ContentLayout({ children }: { children: ReactNode }) {
  const tabs = [{ href: "/dashboard/content", label: "한눈에" }, ...CONTENT_FEATURES.map((f) => ({ href: f.href, label: f.label }))];
  return (
    <div>
      <PageHeader title="SNS·플레이스 글" description="AI 가 쓴 초안을 원장님이 확인하고 직접 올려요. 자동으로 올리지 않아요." />
      <LinkTabs items={tabs} className="mb-5 -mx-4 px-4 sm:mx-0 sm:px-0" />
      {children}
    </div>
  );
}
