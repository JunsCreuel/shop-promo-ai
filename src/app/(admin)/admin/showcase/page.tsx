import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { ShowcaseAdmin } from "@/components/admin/ShowcaseAdmin";

export const metadata: Metadata = { title: "첫 화면 예시" };

/**
 * 첫 화면 예시 띠 관리 (관리자만, 2026-11-17). 행사 세트 결과 화면의 "첫 화면 예시로 올리기"로 올린 카드를
 * 보이기·숨기기·지우기. 메뉴에는 아직 없다 (주소로만: /admin/showcase).
 */
export default async function ShowcasePage() {
  await requireManager();
  return (
    <div className="space-y-6">
      <PageHeader title="첫 화면 예시" />
      <ShowcaseAdmin />
    </div>
  );
}
