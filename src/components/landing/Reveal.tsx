"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * 스크롤하면 한 번만 살짝 떠오르며 나타난다 (opacity + 12px, 400ms).
 * 서버에서는 그냥 보이게 그리고, 처음 열었을 때 화면 아래에 있던 것만 숨겼다가 보여 준다.
 * 그래서 자바스크립트가 늦게 떠도 내용이 사라져 보이지 않는다.
 * delay: 같은 줄 요소끼리 50ms 씩 시차 (최대 5개 정도).
 */
export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "hidden" | "shown">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // 이미 화면 안에 있으면 움직이지 않는다
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 화면 밖 요소만 숨기는 처음 한 번
    setState("hidden");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState("shown");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const cls = state === "hidden" ? "reveal-hidden" : state === "shown" ? "reveal-shown" : "";
  return (
    <div ref={ref} className={`${cls} ${className}`} style={state === "shown" && delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}
