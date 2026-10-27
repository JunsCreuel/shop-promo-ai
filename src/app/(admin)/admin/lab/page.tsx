import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { PosterLab } from "@/components/admin/PosterLab";

export const metadata: Metadata = { title: "포스터 시험" };

/** 포스터 통째로 그리기 시험 (관리자만): 글씨까지 이미지 AI 가 그린 시안을 모델별로 비교 */
export default async function LabPage() {
  await requireManager();
  return (
    <div className="space-y-6">
      <PageHeader title="포스터 시험" />
      <PosterLab />
    </div>
  );
}
