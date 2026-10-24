import Link from "next/link";
import { TypingHeadline } from "./TypingHeadline";
import { Editable } from "@/components/content/SiteText";

/**
 * 첫 화면: Suno 처럼 타이핑 제목 + "만들기 시작" 버튼 하나 (2026-10-24 사용자 지시: 검색창에서 바로 만들지 않고 작업 화면으로).
 * 글은 작업 화면(/create)에서 쓴다. 로그인 전이면 proxy 가 로그인 화면으로 보낸다.
 */
export function HeroPrompt() {
  return (
    <div className="mx-auto max-w-[920px] text-center">
      <TypingHeadline />
      <p className="mt-3 text-base text-white/55 md:text-lg">
        <Editable k="hero.sub" def="문장 한 줄로 배너·포스터·현수막·카드뉴스까지" />
      </p>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        <Link href="/create" className="press inline-flex h-14 items-center gap-2 rounded-full bg-brand-700 px-8 text-lg font-bold text-white shadow-float hover:bg-brand-800 active:bg-brand-900">
          만들기 시작
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 10h12M11 5l5 5-5 5" />
          </svg>
        </Link>
        <Link href="/create/cards" className="press inline-flex h-14 items-center rounded-full border border-white/20 px-6 text-base font-medium text-white/85 hover:bg-white/10">
          카드뉴스 만들기
        </Link>
      </div>
    </div>
  );
}
