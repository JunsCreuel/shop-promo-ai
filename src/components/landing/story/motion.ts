"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

/**
 * 새 첫 화면 움직임 도우미 (2026-11-17). 새 패키지 없이 브라우저 기본 기능만 쓴다.
 * 원칙 (docs/design/landing-references.md 4장): 움직임은 결과물·만드는 과정을 보여 줄 때만,
 * 화면 밖에서는 멈추고, "움직임 줄이기" 설정이면 멈춘 마지막 장면을 보여 준다.
 */

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

function query(q: string): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(q).matches;
}

/** 화면 조건(미디어 쿼리)을 따라간다. 서버·첫 그림(하이드레이션)에서는 false */
export function useMediaQuery(q: string): boolean {
  return useSyncExternalStore(
    (on) => {
      if (typeof window.matchMedia !== "function") return () => {};
      const m = window.matchMedia(q);
      m.addEventListener("change", on);
      return () => m.removeEventListener("change", on);
    },
    () => query(q),
    () => false,
  );
}

/** 움직임 줄이기 설정 */
export const useReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");

const noop = () => () => {};
/** 브라우저에서 열린 뒤인지 (서버·첫 그림에서는 false → 움직임 없는 마지막 장면을 그린다) */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

/** 마우스처럼 올려 놓을 수 있는 기기인지 (휴대폰 터치에서는 기울이기를 끈다) */
export const canHover = () => query("(hover: hover) and (pointer: fine)");

/** 요소가 화면 안에 있는지 (화면 밖에서는 반복 움직임을 멈추려고) */
export function useInView(ref: RefObject<Element | null>, rootMargin = "0px"): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}

/** 스크롤할 때마다 (한 프레임에 한 번만) 부른다. 지우는 함수를 돌려준다 */
export function onScrollFrame(fn: () => void): () => void {
  let raf = 0;
  const tick = () => {
    raf = 0;
    fn();
  };
  const on = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };
  window.addEventListener("scroll", on, { passive: true });
  window.addEventListener("resize", on);
  on();
  return () => {
    window.removeEventListener("scroll", on);
    window.removeEventListener("resize", on);
    if (raf) cancelAnimationFrame(raf);
  };
}
