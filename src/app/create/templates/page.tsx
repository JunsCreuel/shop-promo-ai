import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/config/site";
import InfoTemplatesLoader from "@/components/auto-banner/InfoTemplatesLoader";

export const metadata: Metadata = { title: "정보형 X배너 템플릿" };

/** 정보형 X배너 템플릿 미리보기 ( /create/templates ) */
export default function InfoTemplatesPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-line-soft">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href="/" className="whitespace-nowrap font-display text-lg font-bold">{SITE.name}</Link>
          <Link href="/create" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">자동 제작으로</Link>
        </div>
      </header>
      <div className="mx-auto max-w-[800px] px-5 pb-8 pt-12 text-center">
        <h1 className="text-xl font-bold md:text-2xl">정보형 X배너 템플릿</h1>
        <p className="mt-2 text-base text-muted">실제 매장 배너를 기준으로 만든 배치예요. 사진을 넣고 글을 고쳐서 바로 인쇄용으로 내려받을 수 있어요.</p>
      </div>
      <InfoTemplatesLoader />
    </div>
  );
}
