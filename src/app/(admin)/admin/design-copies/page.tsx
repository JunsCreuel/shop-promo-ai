import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { DesignCopiesPanel } from "@/components/admin/DesignCopiesPanel";
import { copySummary } from "@/lib/designs/copyLinks";
import { listCopyLinkRuns, scanCopyLinks } from "@/lib/designs/copyLinksStore";

export const metadata: Metadata = { title: "수정 사본 정리" };
export const dynamic = "force-dynamic";

/** 예전 수정 사본 정리 (P-016 구조 5-2, 2026-11-28 대표 결정 "웅"): 미리 보기 숫자 · 이어 붙이기 버튼(확인 한 번) · 돌린 기록 */
export default async function DesignCopiesPage() {
  await requireManager();
  const [summary, runs] = await Promise.all([
    scanCopyLinks()
      .then(copySummary)
      .catch(() => null),
    listCopyLinkRuns().catch(() => []),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="수정 사본 정리" />
      {summary ? (
        <DesignCopiesPanel initial={summary} runs={runs} />
      ) : (
        <p className="text-sm text-danger">숫자를 불러오지 못했어요.</p>
      )}
    </div>
  );
}
