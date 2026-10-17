import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/config/site";
import AutoLoader from "@/components/auto-banner/AutoLoader";

export const metadata: Metadata = { title: "배너 자동 제작" };

/** 배너 자동 제작 ( /create ). 1단계: 로그인 없이, AI 없이 옵션 조합으로 시안 4장 */
export default async function CreatePage({ searchParams }: PageProps<"/create">) {
  const { name } = await searchParams;
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-line-soft">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href="/" className="whitespace-nowrap text-lg font-bold">{SITE.name}</Link>
          <Link href="/banner" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
            직접 만들기
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-[1120px] px-5 pt-8">
        <h1 className="text-xl font-bold md:text-2xl">배너 자동 제작</h1>
        <p className="mt-2 text-base text-muted">가게 정보와 원하는 느낌을 고르면 시안 4장을 바로 만들어 드려요.</p>
      </div>
      <AutoLoader initialName={typeof name === "string" ? name.slice(0, 40) : ""} />
    </div>
  );
}
