import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { StoreStripMaker } from "@/components/admin/StoreStripMaker";

export const metadata: Metadata = { title: "매장판 만들기" };
export const dynamic = "force-dynamic";

/** 본사 시안 한 장 → 매장마다 아래 띠(이름 · 전화 · 주소)만 바꾼 매장판. 그림 비용 0원 */
export default async function CampaignPage() {
  await requireManager();
  return (
    <div className="space-y-6">
      <PageHeader title="매장판 만들기" />
      <StoreStripMaker />
    </div>
  );
}
