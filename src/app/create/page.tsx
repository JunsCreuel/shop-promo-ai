import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/config/site";
import AutoLoader from "@/components/auto-banner/AutoLoader";

export const metadata: Metadata = { title: "배너 자동 제작" };

/** 배너 자동 제작 ( /create ). Suno 처럼 입력창 하나 + 조건 설정. 로그인 없이, 1단계는 AI 없이 */
export default async function CreatePage({ searchParams }: PageProps<"/create">) {
  const { name } = await searchParams;
  return (
    <div className="min-h-screen bg-white text-ink">
      <header className="border-b border-line-soft">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5">
          <Link href="/" className="whitespace-nowrap font-display text-lg font-bold">{SITE.name}</Link>
          <div className="flex items-center gap-1">
            <Link href="/create/templates" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
              정보형 X배너
            </Link>
            <Link href="/banner" className="inline-flex h-11 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle">
              직접 만들기
            </Link>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[800px] px-5 pb-6 pt-12 text-center">
        <h1 className="text-xl font-bold md:text-2xl">배너 자동 제작</h1>
        <p className="mt-2 text-base text-muted">가게 주소를 붙여 넣거나 한 줄로 적으면, 같은 디자인으로 여러 크기를 한 번에 만들어 드려요.</p>
      </div>
      <AutoLoader initialName={typeof name === "string" ? name.slice(0, 40) : ""} />
    </div>
  );
}
