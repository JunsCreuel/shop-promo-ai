import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui/PageHeader";
import { ShowcaseAdmin } from "@/components/admin/ShowcaseAdmin";

export const metadata: Metadata = { title: "첫 화면 예시" };

/**
 * 첫 화면 예시 띠 관리 (관리자만, 2026-11-17). 다운로드한 결과물 그림(배너·포스터·전단·카드뉴스)을 올리고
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
