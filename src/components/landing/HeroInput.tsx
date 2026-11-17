"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { HERO_TEXT_MAX, setHeroText } from "@/components/auto-banner/promptStore";

/**
 * 첫 화면 입력창 하나 (2026-11-17 사용자 결정: 첫 화면만 캠펭처럼 "입력창 하나 + 흐르는 결과물", 구조만 참고).
 * 적은 글을 탭 보관함에 맡기고 주문서(/create)로 간다 → 주문서가 "알릴 내용" 칸에 채운다 (바로 만들지 않음).
 * 로그인 전이면 proxy 가 로그인 화면으로 보내고, 로그인·가입 후 질문을 거쳐도 글은 남아 있다. 빈 글이면 빈 주문서.
 */
/** tone: dark = 어두운 사진 위 유리 입력창 (예전 첫 화면), light = 흰 입력창 (2026-11-17 새 첫 화면) */
export function HeroInput({ tone = "dark", className = "" }: { tone?: "dark" | "light"; className?: string }) {
  const router = useRouter();
  const [text, setText] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    setHeroText(text);
    router.push("/create");
  }

  return (
    <form
      onSubmit={submit}
      className={`flex h-16 w-full max-w-[640px] items-center gap-2 rounded-full border pl-6 pr-2 focus-within:border-brand-500 ${tone === "light" ? "border-line bg-white shadow-float" : "mx-auto mt-10 border-white/20 bg-white/10 backdrop-blur"} ${className}`}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={HERO_TEXT_MAX}
        enterKeyHint="go"
        autoComplete="off"
        aria-label="알릴 내용"
        placeholder="해운대 피부관리실, 가을 이벤트 첫 방문 20%"
        // 전역 :focus-visible 테두리(네모)는 알약 모양 안에서 어색해서 끄고, 바깥 알약 테두리 색으로 포커스를 보여 준다
        style={{ outline: "none" }}
        className={`h-full min-w-0 flex-1 bg-transparent text-base md:text-lg ${tone === "light" ? "text-ink placeholder:text-muted" : "text-white placeholder:text-white/40"}`}
      />
      <button type="submit" aria-label="만들기 시작" className="press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 10h12M11 5l5 5-5 5" />
        </svg>
      </button>
    </form>
  );
}
