"use client";

import { useEffect, useState } from "react";

const LINES = [
  "가을 이벤트 현수막 만들어줘",
  "가격표를 고급스럽게",
  "오픈 기념 X배너랑 포스터",
  "다음 주 휴무 공지 깔끔하게",
  "회원권 안내 시크하게",
];

/**
 * 첫 화면 큰 제목. Suno 처럼 예시 문장이 한 글자씩 쓰였다 지워진다.
 * 움직임 줄이기 설정이면 첫 문장을 그대로 보여 준다.
 */
export function TypingHeadline() {
  const [line, setLine] = useState(0);
  const [len, setLen] = useState(LINES[0].length);
  const [phase, setPhase] = useState<"hold" | "erase" | "type">("hold");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(
      () => {
        if (phase === "hold") setPhase("erase");
        else if (phase === "erase") {
          if (len > 0) setLen(len - 1);
          else {
            setLine((line + 1) % LINES.length);
            setPhase("type");
          }
        } else if (len < LINES[line].length) setLen(len + 1);
        else setPhase("hold");
      },
      phase === "hold" ? 2200 : phase === "erase" ? 28 : len === 0 ? 200 : 70,
    );
    return () => window.clearTimeout(t);
  }, [line, len, phase]);

  const text = LINES[line].slice(0, len);
  return (
    <h1 className="text-2xl font-bold leading-snug md:text-3xl">
      <span className="sr-only">가게 정보만 넣으면 배너·현수막·포스터를 자동으로 만들어 드려요</span>
      <span aria-hidden>
        {text}
        <span className="ml-1 inline-block h-[0.9em] w-[3px] translate-y-[0.1em] animate-pulse bg-brand-500 align-baseline" />
      </span>
    </h1>
  );
}
