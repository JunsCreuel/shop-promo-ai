"use client";

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { canHover, clamp, useReducedMotion } from "./motion";

/**
 * 마우스 기울이기 (2026-11-17, Trek 의 "손에 쥔 물건처럼"): 안에 든 결과물이 마우스 쪽으로 살짝 기울고,
 * 반짝임 층(.print-sheen)이 --sheen 을 따라 미끄러진다. 부드럽게 따라가다 다 따라잡으면 멈춘다.
 * 휴대폰 터치·움직임 줄이기 설정이면 아무것도 하지 않는다.
 */
export function Tilt({ children, className = "", max = 8 }: { children: ReactNode; className?: string; max?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const s = useRef({ x: 0, y: 0, gx: 0, gy: 0, raf: 0 });

  function frame() {
    const v = s.current;
    v.x += (v.gx - v.x) * 0.14;
    v.y += (v.gy - v.y) * 0.14;
    const done = Math.abs(v.gx - v.x) < 0.02 && Math.abs(v.gy - v.y) < 0.02;
    if (done) {
      v.x = v.gx;
      v.y = v.gy;
    }
    if (el.current) {
      el.current.style.transform = `perspective(900px) rotateX(${v.x.toFixed(2)}deg) rotateY(${v.y.toFixed(2)}deg)`;
      el.current.style.setProperty("--sheen", `${(70 - v.y * 5).toFixed(1)}%`);
    }
    v.raf = done ? 0 : requestAnimationFrame(frame);
  }
  const kick = () => {
    if (!s.current.raf) s.current.raf = requestAnimationFrame(frame);
  };
  useEffect(() => () => cancelAnimationFrame(s.current.raf), []);

  function move(e: PointerEvent<HTMLDivElement>) {
    if (reduced || !canHover()) return;
    const r = e.currentTarget.getBoundingClientRect();
    s.current.gy = (clamp((e.clientX - r.left) / r.width) - 0.5) * 2 * max;
    s.current.gx = -(clamp((e.clientY - r.top) / r.height) - 0.5) * 2 * max * 0.75;
    kick();
  }
  function leave() {
    s.current.gx = 0;
    s.current.gy = 0;
    kick();
  }

  return (
    <div ref={el} onPointerMove={move} onPointerLeave={leave} className={`will-change-transform ${className}`}>
      {children}
    </div>
  );
}
