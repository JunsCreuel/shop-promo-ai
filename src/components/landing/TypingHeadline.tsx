"use client";

import { useEffect, useState } from "react";
import { useSiteList } from "@/components/content/SiteText";
import { DEFAULT_HERO_LINES } from "./heroLines";

/**
 * 첫 화면 큰 제목 (어두운 히어로 위, 흰 글씨). 질문 문장이 한 글자씩 쓰였다 지워진다.
 * 움직임 줄이기 설정이면 첫 문장을 그대로 보여 준다.
 */
export function TypingHeadline() {
  // 관리자 화면에서 고친 문장이 있으면 그것
  const LINES = useSiteList("heroLines", DEFAULT_HERO_LINES);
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
        } else if (len < (LINES[line] ?? "").length) setLen(len + 1);
        else setPhase("hold");
      },
      phase === "hold" ? 2200 : phase === "erase" ? 28 : len === 0 ? 200 : 70,
    );
    return () => window.clearTimeout(t);
  }, [line, len, phase, LINES]);

  const text = (LINES[line] ?? "").slice(0, len);
  return (
    <h1 className="flex min-h-[2.6em] items-center md:min-h-[1.3em] justify-center text-2xl font-bold leading-tight text-white md:text-3xl">
      <span className="sr-only">{LINES[0]}</span>
      <span aria-hidden>
        {text}
        <span className="ml-1 inline-block h-[0.9em] w-[3px] translate-y-[0.1em] animate-pulse bg-brand-500 align-baseline" />
      </span>
    </h1>
  );
}
