import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { ReelStudio } from "@/components/reels/ReelStudio";

export const metadata: Metadata = { title: "릴스 만들기" };
export const dynamic = "force-dynamic";

/** 사진 · 영상 → 세로 릴스 영상과 인스타 글. 영상은 브라우저에서 만든다 (그림 비용 0원) */
export default async function ReelsPage() {
  await requireManager();
  return (
    <div className="space-y-6">
      <PageHeader title="릴스 만들기" />
      <ReelStudio />
    </div>
  );
}
