import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HelpGrid } from "@/components/help/HelpGrid";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const metadata: Metadata = { title: "자주 묻는 질문" };

/** 자주 묻는 질문 모음 ( /help ). 누구나 볼 수 있다. 크몽 고객센터 형식 (2026-11-17 사용자 지시) — 경로 16px 회색 · 제목 32px · 분류별 목록 */
export default function HelpPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <SiteHeader />
      <main className="mx-auto max-w-[1120px] px-5 pb-24 pt-10">
        <p className="text-base text-muted">
          <Link href="/help" className="hover:text-ink">
            PROMO 고객센터
          </Link>
          <span aria-hidden className="mx-2">
            ›
          </span>
          <span className="text-ink">자주 묻는 질문</span>
        </p>
        <h1 className="mt-4 text-2xl font-bold">자주 묻는 질문</h1>
        <div className="mt-10">
          <HelpGrid />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
