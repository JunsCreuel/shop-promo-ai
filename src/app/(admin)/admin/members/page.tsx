import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { MembersTable } from "@/components/admin/MembersTable";
import { listMembers } from "@/lib/admin/members";
import { INDUSTRIES } from "@/components/auto-banner/brief";

export const metadata: Metadata = { title: "회원 관리" };
export const dynamic = "force-dynamic";

/** 회원 관리: 가입한 사람 목록(번호·이메일·가게·등급·남은 크레딧) + 등급 지급 (결제가 붙기 전 임시) */
export default async function MembersPage() {
  await requireManager();
  const rows = await listMembers().catch(() => null);
  const industry = Object.fromEntries(INDUSTRIES.map((i) => [i.id, i.label]));
  return (
    <div className="space-y-6">
      <PageHeader title="회원 관리" />
      {rows ? (
        <MembersTable rows={rows.map((r) => ({ ...r, industry: industry[r.industry] ?? "" }))} />
      ) : (
        <p className="text-sm text-danger">목록을 불러오지 못했어요.</p>
      )}
    </div>
  );
}
