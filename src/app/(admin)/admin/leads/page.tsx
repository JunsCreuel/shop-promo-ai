import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { LeadsTable } from "@/components/admin/LeadsTable";
import { listLeads } from "@/lib/leads/store";

export const metadata: Metadata = { title: "상담 신청" };
export const dynamic = "force-dynamic";

/** 관리 서비스 상담 신청 목록 (상담 완료 표시 · 지우기). 완료한 지 1년 지나면 자동으로 지움 (retention) */
export default async function LeadsPage() {
  await requireManager();
  const rows = await listLeads().catch(() => null);
  return (
    <div className="space-y-6">
      <PageHeader title="상담 신청" />
      {rows ? (
        <LeadsTable rows={rows} />
      ) : (
        <p className="text-sm text-danger">목록을 불러오지 못했어요.</p>
      )}
    </div>
  );
}
