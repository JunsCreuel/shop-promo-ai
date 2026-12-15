"use client";

import { useEffect, useState } from "react";
import { Arrow } from "./ConsultForm";

/** 첫 화면 오른쪽 위에 늘 떠 있는 "상담 신청". 신청서가 화면에 보이면 물러난다 */
export function ConsultPill({ label }: { label: string }) {
  const [hide, setHide] = useState(false);
  useEffect(() => {
    const form = document.getElementById("consult");
    if (!form) return;
    const io = new IntersectionObserver(([e]) => setHide(e.isIntersecting), { threshold: 0.3 });
    io.observe(form);
    return () => io.disconnect();
  }, []);
  return (
    <a
      href="#consult"
      tabIndex={hide ? -1 : undefined}
      aria-hidden={hide || undefined}
      className={`fixed right-5 top-4 z-30 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-base font-bold text-white ring-1 ring-white/25 transition-opacity duration-200 hover:bg-black md:right-10 md:top-8 md:h-14 md:px-7 md:text-lg ${hide ? "pointer-events-none opacity-0" : ""}`}
    >
      {label}
      <Arrow />
    </a>
  );
}
