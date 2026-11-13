import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { EventEvalLab } from "@/components/admin/EventEvalLab";

export const metadata: Metadata = { title: "세트 기획 시험" };

/**
 * 세트 기획 시험 (관리자만, 2026-11-13). 지시문을 고칠 때마다 고정 시험 입력 3개로 돌려 결과를 비교한다.
 * 메뉴에는 아직 없다 (주소로만: /admin/event-eval).
 */
export default async function EventEvalPage() {
  await requireManager();
  return (
    <div className="space-y-6">
      <PageHeader title="세트 기획 시험" />
      <EventEvalLab />
    </div>
  );
}
