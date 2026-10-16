import type { Metadata } from "next";
import { QUOTAS_ARE_PLACEHOLDERS } from "@/config/plans";
import { loadAdminShopRows } from "@/lib/admin/shopList";
import { requireManager } from "@/lib/auth/guards";
import { kstDate } from "@/lib/utils/time";
import { ShopListView } from "@/components/admin/ShopListView";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "가게 목록" };

/** 매니저 홈: 전체 가게의 요금제·구독·공개 상태, 방문 일정, 이번 달 AI 사용량 */
export default async function AdminShopsPage() {
  // 틀(layout)에서도 확인하지만, 화면마다 서버에서 한 번 더 확인한다.
  await requireManager();
  const rows = await loadAdminShopRows();

  return (
    <div className="space-y-4">
      <PageHeader title="가게 목록" description="전체 가게의 요금제·결제 상태, 방문 일정, 이번 달 AI 사용량을 봐요." />
      {QUOTAS_ARE_PLACEHOLDERS && (
        <Notice tone="warning" title="생성 횟수는 아직 임시 한도예요">
          요금제별 생성 횟수가 정해지지 않아 시험용 값으로 세고 있어요. &quot;생성 횟수 다 씀&quot; 표시도 임시 한도 기준이에요.
        </Notice>
      )}
      <ShopListView rows={rows} today={kstDate()} />
    </div>
  );
}
