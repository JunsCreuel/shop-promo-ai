import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { PosterLab } from "@/components/admin/PosterLab";
import { FullLab } from "@/components/admin/FullLab";
import { SceneLab } from "@/components/admin/SceneLab";
import { LayerLab } from "@/components/admin/LayerLab";

export const metadata: Metadata = { title: "포스터 시험" };

/**
 * 포스터 시험 (관리자만).
 *   전체 렌더: 평평한 밑그림 한 장 전체를 이미지 AI 가 광고 이미지로 다시 그리고 글자를 대조 (2026-11-17, 코드 배치 대신 렌더 형식 시험)
 *   (3D 마무리 렌더 시험 칸은 2026-11-18 사용자 지시 "3D 렌더는 아예 지워 버려, 더 이상 필요 없어"로 지움. 손님 흐름의 3D 마무리(lib/auto/finish.ts)는 그대로)
 *   장면 사진 한 장: 우리 홍보물이 가게에 걸린 장면 등 화면용 사진 (2026-11-19 로그인 화면 왼쪽 판용)
 *   레이어로 나누기: 홍보물 그림 한 장을 투명 레이어로 나눠 끌어 옮겨 보기 (2026-11-19, 손님 수정 화면 전 시험)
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
        <h2 className="text-lg font-bold">레이어로 나누기</h2>
        <LayerLab />
      </section>
      <section className="space-y-4 border-t border-line pt-8">
        <h2 className="text-lg font-bold">장면 사진 한 장</h2>
        <SceneLab />
      </section>
      <section className="space-y-4 border-t border-line pt-8">
        <h2 className="text-lg font-bold">글씨까지 통째로 그리기</h2>
        <PosterLab />
      </section>
    </div>
  );
}
