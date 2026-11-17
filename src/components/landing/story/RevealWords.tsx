"use client";

import { useEffect, useRef, useState } from "react";
import { clamp, onScrollFrame, useReducedMotion } from "./motion";

/**
 * 큰 한 문장을 스크롤에 맞춰 낱말 하나씩 진하게 (2026-11-17, Trek 의 "낱말 하나씩 드러나기").
 * 문장이 화면 아래쪽에 들어올 때 시작해 화면 가운데쯤에서 다 진해진다. 거꾸로 올리면 다시 흐려진다.
 * 서버·자바스크립트 없이 열면 전부 진한 글자 (읽을 수 없게 되는 일이 없게), 움직임 줄이기 설정이면 전부 진하게 고정.
 */
export function RevealWords({ words, className = "" }: { words: readonly string[]; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const [lit, setLit] = useState(words.length);

  useEffect(() => {
    if (reduced) return;
    return onScrollFrame(() => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 윗변이 화면 90% 에 오면 0, 문장이 화면 가운데쯤 오면 다 진해짐
      const p = clamp((vh * 0.9 - r.top) / (vh * 0.3 + r.height));
      setLit(Math.round(p * words.length));
    });
  }, [reduced, words.length]);

  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <span key={i} className={`transition-colors duration-300 ease-out ${reduced || i < lit ? "text-ink" : "text-ink/15"}`}>
          {w}{" "}
        </span>
      ))}
    </p>
  );
}
