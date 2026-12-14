import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { appRequests } from "@/lib/clients/briefStore";
import { AppRequests } from "@/components/admin/AppRequests";

export const metadata: Metadata = { title: "앱 요청" };
export const dynamic = "force-dynamic";

/** 사장님들이 앱에서 부탁한 것을 가게 가리지 않고 최근 순으로 (처리는 "제작 요청"에서) */
export default async function AppRequestsPage() {
  const me = await requireManager();
  const rows = await appRequests(me.uid).catch(() => null);
  return (
    <div className="space-y-6">
      <PageHeader title="앱 요청" />
      {rows ? <AppRequests rows={rows} /> : <p className="text-sm text-danger">목록을 불러오지 못했어요.</p>}
    </div>
  );
}
