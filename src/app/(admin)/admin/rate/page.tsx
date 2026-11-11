import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { RateLabLoader } from "@/components/admin/RateLabLoader";

export const metadata: Metadata = { title: "디자인 평가" };

/**
 * 디자인 평가 (관리자만, 2026-11-11 사용자 지시 "손님 수가 쌓이기 전에 내가 학습시킬 방법").
 * 예시 내용으로 시안 4장을 뽑아 좋음/별로·이유를 남긴다. 다음 단계에서 좋음을 받은 설계를 새 배너 분석에 예시로 넣는다.
 */
export default async function RatePage() {
  await requireManager();
  return (
    <div className="space-y-6">
      <PageHeader title="디자인 평가" />
      <RateLabLoader />
    </div>
  );
}
