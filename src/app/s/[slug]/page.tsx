import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "가게 페이지" };

/**
 * 손님이 보는 가게 공개 페이지 /s/[slug]
 * [모듈 C 가 구현] 서버에서 가게 문서와 채택 문구를 읽어 템플릿으로 그린다.
 */
export default function PublicShopPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20">
      <EmptyState icon="store" title="가게 페이지 준비 중" description="곧 이곳에서 가게 소개를 보실 수 있어요." />
    </div>
  );
}
