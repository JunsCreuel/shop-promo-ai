"use client";

import { useEffect, useState } from "react";
import { pingFunnel } from "@/components/funnel/ping";
import { MAKER_OPEN } from "@/lib/site/areas";
import { Arrow } from "./ConsultForm";

/**
 * 머리줄에 체험 링크가 없을 때만 휴대폰 화면 아래에 붙어 있는 "2주 무료 체험 신청" 띠 (PC 는 머리줄 버튼이 늘 보여서 없음). 신청서에 닿으면 물러나고, 신청서를 지나 푸터까지 내려가도 다시 나오지 않는다.
 * 이 화면에서 신청서로 가는 링크(머리줄 · 메뉴 · 이 띠)를 누르면 "상담 버튼 누름"을 한 번 센다.
 */
export function ConsultBar({ label }: { label: string }) {
  const [hide, setHide] = useState(false);
  useEffect(() => {
    if (!MAKER_OPEN) return;
    const form = document.getElementById("consult");
    if (!form) return;
    const io = new IntersectionObserver(([e]) => setHide(e.isIntersecting || e.boundingClientRect.top < 0), { threshold: [0, 0.15] });
    io.observe(form);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (a?.getAttribute("href")?.endsWith("#consult")) pingFunnel("consult");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  if (!MAKER_OPEN) return null;
  return (
    <div
      inert={hide}
      className={`fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-line-soft bg-white px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 transition-transform duration-200 ease-out motion-reduce:transition-none md:hidden ${hide ? "translate-y-full" : ""}`}
    >
      <a href="#consult" className="press inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand-500 text-base font-bold text-ink">
        {label}
        <Arrow />
      </a>
    </div>
  );
}
