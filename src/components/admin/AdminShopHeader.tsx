import type { ReactNode } from "react";
import { adminShopNav } from "@/config/nav";
import type { PlanId, ShopStatus } from "@/lib/types";
import { LinkTabs } from "@/components/ui/Tabs";
import { PageHeader } from "@/components/ui/PageHeader";
import { PlanBadge, PublishBadge } from "./StatusBadges";

/** 가게 상세·방문 기록·월간 화면 위쪽: 가게 이름, 요금제·공개 상태, 화면 이동 탭 */
export function AdminShopHeader({
  shop,
  description,
  actions,
}: {
  shop: { id: string; name: string; plan: PlanId; status: ShopStatus };
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5">
      <PageHeader
        backHref="/admin"
        backLabel="가게 목록"
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span data-testid="admin-shop-name">{shop.name || "(이름 없는 가게)"}</span>
            <PlanBadge plan={shop.plan} />
            <PublishBadge status={shop.status} />
          </span>
        }
        description={description}
        actions={actions}
      />
      <LinkTabs items={adminShopNav(shop.id)} className="-mt-2" />
    </div>
  );
}
