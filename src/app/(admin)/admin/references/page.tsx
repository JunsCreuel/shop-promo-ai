import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { RefsManager } from "@/components/admin/RefsManager";
import { REF_GROUPS, REF_SHAPES } from "@/lib/auto/refs";

export const metadata: Metadata = { title: "배너 레퍼런스" };

/** 상용 배너 레퍼런스 모음 (AI 검수가 비교 기준으로 씀, 손님에게는 보이지 않음) */
export default async function ReferencesPage() {
  await requireManager();
  return (
    <div className="space-y-6">
      <PageHeader title="배너 레퍼런스" />
      <RefsManager
        groups={REF_GROUPS.map((g) => ({ ...g }))}
        shapes={REF_SHAPES.map((s) => ({ ...s }))}
      />
    </div>
  );
}
