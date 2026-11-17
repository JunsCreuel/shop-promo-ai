import { TypingHeadline } from "./TypingHeadline";
import { HeroInput } from "./HeroInput";
import { Editable } from "@/components/content/SiteText";

/**
 * 첫 화면: 타이핑 제목 + 입력창 하나 (2026-11-17 사용자 결정, 예전에는 "만들기 시작" 버튼 하나).
 * 적은 글은 주문서(/create)의 "알릴 내용"에 채워진다. 로그인 전이면 proxy 가 로그인 화면으로 보낸다.
 */
export function HeroPrompt() {
  return (
    <div className="mx-auto max-w-[920px] text-center">
      <TypingHeadline />
      <p className="mt-3 text-base text-white/55 md:text-lg">
        <Editable k="hero.sub" def="문장 한 줄로 배너·포스터·현수막·카드뉴스까지" />
      </p>
      <HeroInput />
    </div>
  );
}
