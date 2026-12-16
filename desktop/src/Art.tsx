import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import type { ChannelId } from "./project";
import cake from "./samples/cake.webp";
import card1 from "./samples/card-1.webp";
import card2 from "./samples/card-2.webp";
import card3 from "./samples/card-3.webp";
import hand from "./samples/hand.webp";
import posterPic from "./samples/poster.webp";
import reelPic from "./samples/reel.webp";
import reel from "./samples/reel.webm";
import slice from "./samples/slice.webp";
import words from "./samples/words.webp";

/**
 * 만들 결과물의 실제 모습. 지어낸 가게 한 곳의 같은 소식을 이 프로그램의 편집기와 사이트의 카드 그리기 코드로 만든 예시다.
 * 높이는 감싼 곳의 --art 를 따른다.
 */
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const OBJECT = "block rounded-print shadow-object";

export function Art({ channel }: { channel: ChannelId }): ReactNode {
  if (channel === "reels") return <video src={reel} poster={reelPic} autoPlay={!calm()} muted loop playsInline tabIndex={-1} aria-hidden className={cn(OBJECT, "aspect-[9/16] h-(--art) bg-ink object-cover")} />;
  if (channel === "poster") return <img src={posterPic} alt="" className={cn(OBJECT, "h-(--art)")} />;
  if (channel === "cards")
    return (
      <span className="relative block h-(--art) w-[calc(var(--art)*1.02)]">
        <img src={card3} alt="" className={cn(OBJECT, "absolute top-[7%] right-0 h-[74%] rotate-6")} />
        <img src={card2} alt="" className={cn(OBJECT, "absolute top-[10%] left-[21%] h-[80%] rotate-1")} />
        <img src={card1} alt="" className={cn(OBJECT, "absolute bottom-0 left-0 h-[86%] -rotate-3")} />
      </span>
    );
  return <BlogPage />;
}

/** 블로그 글 한 편의 첫 화면 */
export const BlogPage = () => (
  <span className={cn(OBJECT, "flex aspect-[3/4] h-(--art) flex-col overflow-hidden bg-surface px-[1.7em] py-[1.5em] text-left text-[calc(var(--art)/25)]")}>
    <b className="text-[1.65em] leading-snug break-keep">크리스마스 케이크 예약</b>
    <span className="mt-[0.5em] text-[0.85em] text-muted">밀담 베이커리</span>
    <img src={cake} alt="" className="mt-[1em] aspect-[1.6] w-full object-cover" />
    <span className="mt-[1em] leading-relaxed break-keep">윗면에는 통딸기, 옆면에는 반으로 가른 딸기, 시트 사이에도 딸기 한 줄</span>
    <b className="mt-[0.9em]">12월 20일까지 예약</b>
    <span className="mt-[0.2em]">딸기 생크림 1호 · 32,000원</span>
  </span>
);

/** 시작하는 방법마다 놓는 것 */
export const PhotoArt = () => (
  <span className="relative block h-(--art) w-[calc(var(--art)*1.1)]">
    <img src={cake} alt="" className={cn(OBJECT, "absolute top-[4%] right-0 h-[52%] rotate-3")} />
    <img src={hand} alt="" className={cn(OBJECT, "absolute bottom-0 left-[6%] h-[80%] -rotate-3")} />
    <img src={slice} alt="" className={cn(OBJECT, "absolute right-[8%] bottom-[2%] h-[58%] rotate-1")} />
  </span>
);
export const WordsArt = ({ channel }: { channel: ChannelId }) =>
  channel === "poster" ? (
    <img src={words} alt="" className={cn(OBJECT, "h-(--art)")} />
  ) : (
    <span className={cn(OBJECT, "flex aspect-[3/4] h-(--art) flex-col gap-[0.9em] bg-surface p-[1.9em] text-left text-[calc(var(--art)/19)] leading-snug")}>
      <b className="text-[1.25em]">밀담 베이커리</b>
      <span>딸기 생크림 1호 32,000원</span>
      <span>크리스마스 예약은 12월 20일까지</span>
      <span>픽업 12월 23~25일</span>
      <span aria-hidden className="h-[1.3em] w-[2px] bg-brand-500" />
    </span>
  );
