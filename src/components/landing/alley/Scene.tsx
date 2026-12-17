"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * 첫 화면의 한 장면. 화면 아래에 있을 때 data-in="0", 들어오면 "1" (한 번만) — 움직임은 alley.css 가 이 값으로 건다.
 * 스크립트가 없으면 값이 붙지 않아 다 보인 채로 둔다.
 */
export function Scene({ children, className = "", id, label }: { children: ReactNode; className?: string; id?: string; label?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.getBoundingClientRect().top < window.innerHeight * 0.8) return;
    el.dataset.in = "0";
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.dataset.in = "1";
        io.disconnect();
      },
      { rootMargin: "0px 0px -28% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={ref} id={id} aria-label={label} className={`relative overflow-hidden ${className}`}>
      {children}
    </section>
  );
}

/**
 * 칸을 꽉 채우는 사진 무대: 사진이 잘려도 그 위에 얹은 것(캐릭터 · 포스터)이 사진 속 자리에 그대로 붙어 있다.
 * ratio = 사진 가로/세로, x · y = 넘칠 때 보일 자리(0~1), zoom = 사진을 더 당겨 보는 배율. 안쪽 자리는 사진 크기의 %.
 */
export function Stage({ ratio, x = 0.5, y = 0.5, zoom = 1, src, sizes = "100vw", children, className = "" }: { ratio: number; x?: number; y?: number; zoom?: number; sizes?: string; src: [small: string, sw: number, big: string, bw: number]; children?: ReactNode; className?: string }) {
  const [small, sw, big, bw] = src;
  return (
    <div className={`al-stage ${className}`}>
      <div className="al-photo" style={{ "--r": ratio, "--x": x, "--y": y, "--z": zoom } as CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 크기별로 미리 만든 사진 */}
        <img src={small} srcSet={`${small} ${sw}w, ${big} ${bw}w`} sizes={sizes} alt="" decoding="async" className="block h-full w-full" />
        {children}
      </div>
    </div>
  );
}
