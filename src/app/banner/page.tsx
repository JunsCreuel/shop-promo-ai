import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/config/site";
import EditorLoader from "@/components/banner-editor/EditorLoader";

export const metadata: Metadata = { title: "배너 만들기" };

/** 배너 편집기 ( /banner ). 1단계: 로그인 없이 써 보기, 저장 없이 PNG 내려받기. */
export default function BannerPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-line-soft">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href="/" className="whitespace-nowrap font-display text-lg font-bold">{SITE.name}</Link>
          <Link href="/create" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">자동으로 만들기</Link>
        </div>
      </header>
      <EditorLoader />
    </div>
  );
}
