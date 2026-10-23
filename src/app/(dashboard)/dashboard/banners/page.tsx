import type { Metadata } from "next";
import Link from "next/link";
import { BannerWorkspace } from "@/components/banner/BannerWorkspace";
import { ButtonLink, EmptyState, Notice, PageHeader } from "@/components/ui";
import { canUseFeature } from "@/config/plans";
import { requireDashboardShop } from "@/lib/auth/context";
import { toWorkspaceData } from "@/lib/banner/clientData";
import { getBannersContent } from "@/lib/db/content";
import { getQuotaSummary } from "@/lib/quota/summary";
import { isSubscriptionUsable } from "@/lib/types";
import { findQuotaItem } from "@/lib/types/api";
import { kstDate } from "@/lib/utils/time";

export const metadata: Metadata = { title: "배너" };

/**
 * /dashboard/banners — 이벤트·메뉴판·공지 배너 만들기 (모듈 D)
 *
 * 원장님 본인 가게, 또는 매니저가 "대신 수정하기"로 고른 가게(프리미엄)를 다룬다.
 * → 언제나 requireDashboardShop() 의 shop.id 를 쓰고, 화면에는 필요한 필드만 골라 넘긴다(toWorkspaceData).
 */
export default async function BannersPage() {
  const { shop, subscription, actingAs } = await requireDashboardShop();

  if (!shop.name.trim()) {
    return (
      <div>
        <PageHeader title="배너" description="이벤트·메뉴판·공지 배너를 만들고 다운로드해요." />
        <EmptyState
          icon="store"
          title="가게 이름부터 넣어 주세요"
          description="배너에는 가게 이름·메뉴·이벤트가 들어가요. 가게 정보를 먼저 입력해 주세요."
          action={<ButtonLink href="/dashboard/shop">가게 정보 입력하기</ButtonLink>}
        />
      </div>
    );
  }

  const [content, quota] = await Promise.all([getBannersContent(shop.id), getQuotaSummary(shop)]);
  // 매니저는 관리 목적으로 언제나, 원장님은 구독이 살아 있을 때 (서버 API 도 같은 규칙으로 다시 확인)
  const usable = actingAs === "manager" || isSubscriptionUsable(subscription);
  const canGenerate = usable && canUseFeature(shop.plan, "P3", actingAs);
  const quotaItem = quota ? findQuotaItem(quota, "P3", actingAs) : null;

  return (
    <div className="space-y-5">
      <PageHeader title="배너" description="인스타그램에 올릴 이벤트·메뉴판·공지 배너를 만들고 다운로드해요." />
      {!usable && (
        <Notice tone="warning" title="요금제 결제 후 배너를 만들 수 있어요">
          결제하면 바로 배너를 만들고 다운로드할 수 있어요.{" "}
          <Link href="/dashboard/billing" className="font-semibold underline">
            요금제 보기
          </Link>
        </Notice>
      )}
      <BannerWorkspace data={toWorkspaceData(shop, content, kstDate())} canEdit={usable} canGenerate={canGenerate} initialQuota={quotaItem} />
    </div>
  );
}
