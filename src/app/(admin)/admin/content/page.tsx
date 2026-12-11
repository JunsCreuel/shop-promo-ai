import type { Metadata } from "next";
import { requireManager } from "@/lib/auth/guards";
import { getSiteContent } from "@/lib/content/store";
import { DEFAULT_AI_DATA } from "@/lib/auto/references";
import { EXAMPLES } from "@/components/auto-banner/parse";
import { DEFAULT_HERO_LINES } from "@/components/landing/heroLines";
import { ContentEditor } from "@/components/admin/ContentEditor";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: "화면·AI 데이터" };

/** 관리자: 첫 화면 질문 문장·예시 문장, AI 가 참고하는 레퍼런스·광고 멘트를 고친다 (저장 즉시 반영) */
export default async function AdminContentPage() {
  await requireManager();
  const content = await getSiteContent();
  return (
    <div className="space-y-4">
      <PageHeader title="화면·AI 데이터" />
      <ContentEditor
        lists={{
          heroLines: content.lists.heroLines ?? DEFAULT_HERO_LINES,
          examples: content.lists.examples ?? EXAMPLES,
        }}
        defaults={{ heroLines: DEFAULT_HERO_LINES, examples: EXAMPLES }}
        ai={content.ai}
        aiDefault={DEFAULT_AI_DATA}
      />
    </div>
  );
}
