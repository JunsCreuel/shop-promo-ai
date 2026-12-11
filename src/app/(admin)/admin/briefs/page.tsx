import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { getManagerEmailsRaw } from "@/lib/env";
import { parseManagerEmails } from "@/lib/auth/roles";
import { openBriefs } from "@/lib/clients/briefStore";
import { BriefDesk } from "@/components/admin/BriefDesk";

export const metadata: Metadata = { title: "제작 요청" };
export const dynamic = "force-dynamic";

/** 사장님 앱 "홍보물 만들어 보기"로 맡긴 주문서: 대표 확인 → 담당자 전달 → 시안 보냄 */
export default async function BriefsPage() {
  const me = await requireManager();
  const rows = await openBriefs().catch(() => null);
  return (
    <div className="space-y-6">
      <PageHeader title="제작 요청" />
      {!rows ? (
        <p className="text-sm text-danger">목록을 불러오지 못했어요.</p>
      ) : (
        <BriefDesk
          rows={rows}
          staff={parseManagerEmails(getManagerEmailsRaw())}
          me={me.email.toLowerCase()}
        />
      )}
    </div>
  );
}
