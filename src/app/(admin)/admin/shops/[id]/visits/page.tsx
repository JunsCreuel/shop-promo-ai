import type { Metadata } from "next";
import { canKeepVisits, requireAdminPageShop } from "@/lib/admin/guard";
import { listVisitViews } from "@/lib/admin/visits";
import { PHOTO_KIND_LABELS } from "@/lib/types";
import { kstDate } from "@/lib/utils/time";
import { AdminShopHeader } from "@/components/admin/AdminShopHeader";
import { VisitsManager } from "@/components/admin/VisitsManager";

export const metadata: Metadata = { title: "방문 기록" };

/** 매니저 방문 기록: 방문 메모, 월간 계획용 메모, 할 일, 다음 방문일 */
export default async function AdminVisitsPage({ params }: PageProps<"/admin/shops/[id]/visits">) {
  const { id } = await params;
  const { shop } = await requireAdminPageShop(id);
  const visits = await listVisitViews(shop.id);
  // 사진 고르기용: id 와 이름만 넘긴다
  const photos = shop.photos.map((p) => ({
    id: p.id,
    note: p.note,
    label: `${PHOTO_KIND_LABELS[p.kind]}${p.note ? ` · ${p.note}` : ""}`,
  }));

  return (
    <div>
      <AdminShopHeader shop={shop} description="방문 메모와 할 일, 다음 방문일을 남겨요." />
      <VisitsManager shopId={shop.id} canWrite={canKeepVisits(shop)} initialVisits={visits} photos={photos} today={kstDate()} />
    </div>
  );
}
