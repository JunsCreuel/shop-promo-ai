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
          <Link href="/" className="text-lg font-bold">{SITE.name}</Link>
          <p className="text-base font-medium text-muted">배너 만들기</p>
        </div>
      </header>
      <EditorLoader />
    </div>
  );
}
