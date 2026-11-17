import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { PosterLab } from "@/components/admin/PosterLab";
import { FinishLabLoader } from "@/components/admin/FinishLabLoader";
import { FullLab } from "@/components/admin/FullLab";

export const metadata: Metadata = { title: "포스터 시험" };

/**
 * 포스터 시험 (관리자만).
 *   전체 렌더: 평평한 밑그림 한 장 전체를 이미지 AI 가 광고 이미지로 다시 그리고 글자를 대조 (2026-11-17, 코드 배치 대신 렌더 형식 시험)
 *   3D 마무리 렌더: 코드가 그린 3D 밑그림을 이미지 AI 가 고급 3D 렌더로 다시 그린 것을 비교 (2026-11-12)
 *   글씨까지 통째로: 글씨까지 이미지 AI 가 그린 시안을 모델별로 비교
 */
export default async function LabPage() {
  await requireManager();
  return (
    <div className="space-y-6">
      <PageHeader title="포스터 시험" />
      <section className="space-y-4">
        <h2 className="text-lg font-bold">전체 렌더</h2>
        <FullLab />
      </section>
      <section className="space-y-4 border-t border-line pt-8">
        <h2 className="text-lg font-bold">3D 마무리 렌더</h2>
        <FinishLabLoader />
      </section>
      <section className="space-y-4 border-t border-line pt-8">
        <h2 className="text-lg font-bold">글씨까지 통째로 그리기</h2>
        <PosterLab />
      </section>
    </div>
  );
}
