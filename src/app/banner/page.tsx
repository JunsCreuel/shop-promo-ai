import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/config/site";
import EditorLoader from "@/components/banner-editor/EditorLoader";

export const metadata: Metadata = { title: "배너 만들기" };

/** 배너 편집기 ( /banner ). 1단계: 로그인 없이 써 보기, 저장 없이 PNG 내려받기. */
export default function BannerPage() {
  return (
    <div className="min-h-screen bg-white text-[#191f28]">
      <header className="border-b border-black/5">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" className="text-[18px] font-bold">{SITE.name}</Link>
          <p className="text-[15px] font-medium text-[#4e5968]">배너 만들기</p>
        </div>
      </header>
      <EditorLoader />
    </div>
  );
}
