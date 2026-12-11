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
export function HeroInput({
  tone = "dark",
  className = "",
}: {
  tone?: "dark" | "light";
  className?: string;
}) {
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
      // 2026-11-26 P-012 묶음 4 (아임웹식 가운데 첫 화면): 알약 → 큰 입력 상자 (모서리 8, 알약은 칩에만). 휴대폰은 글 칸 아래 버튼이 가로 가득(48), 넓으면 한 줄
      className={`flex w-full max-w-[640px] flex-col gap-2 rounded-btn border p-2 text-left sm:flex-row sm:items-center ${tone === "light" ? "border-line bg-white shadow-float focus-within:border-ink" : "mx-auto mt-10 border-white/20 bg-white/10 backdrop-blur focus-within:border-white/60"} ${className}`}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={HERO_TEXT_MAX}
        enterKeyHint="go"
        autoComplete="off"
        aria-label="알릴 내용"
        placeholder="해운대 국밥집, 점심 특선 9,000원"
        // 전역 :focus-visible 테두리는 상자 안에서 겹쳐 보여서 끄고, 바깥 상자 테두리 색(ink)으로 포커스를 보여 준다
        style={{ outline: "none" }}
        className={`h-12 min-w-0 flex-1 bg-transparent px-3 text-base md:text-lg ${tone === "light" ? "text-ink placeholder:text-muted" : "text-white placeholder:text-white/40"}`}
      />
      {/* 2026-11-25 컨설팅: 화살표만 있던 버튼 → 누르면 일어날 일을 글로. 2026-11-26 대표: 버튼 말은 사이트 전체 "무료로 만들어 보기" 하나 */}
      <button
        type="submit"
        className="press inline-flex h-12 shrink-0 items-center justify-center whitespace-nowrap rounded-btn bg-brand-700 px-6 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900"
      >
        무료로 만들어 보기
      </button>
    </form>
  );
}
