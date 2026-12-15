"use client";

import { useEffect, useState } from "react";
import { Editable, useSiteText } from "@/components/content/SiteText";

/**
 * 첫 화면 큰 제목 두 줄: 다 보인 채로 멈췄다가 → 한 글자씩 지우고 → 다시 한 글자씩 쓴다 (되풀이).
 * 끝의 주황 막대가 글자 쓰는 자리(커서)처럼 깜빡인다. 서버 · 첫 그림 · "움직임 줄이기" 설정 · 관리자가 고치는 중에는 다 보인 채로 멈춤.
 * 글은 사이트 글자 키(k1 · k2) 그대로라 관리자 "수정"으로 고칠 수 있다.
 */
const HOLD_MS = 2600;
const ERASE_MS = 45;
const GAP_MS = 350;
const TYPE_MS = 110;

export function TypingTitle({ k1, def1, k2, def2, line = "min-h-[1.25em]", first = "" }: { k1: string; def1: string; k2: string; def2: string; line?: string; /** 첫 줄만 다른 글자 크기 */ first?: string }) {
  const a = useSiteText(k1, def1);
  const b = useSiteText(k2, def2);
  const total = a.value.length + b.value.length;
  const [len, setLen] = useState(total);
  const [phase, setPhase] = useState<"hold" | "erase" | "type">("hold");
  const [still, setStill] = useState(true);
  const editing = a.editing || b.editing;

  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(q.matches);
    sync();
    q.addEventListener("change", sync);
    return () => q.removeEventListener("change", sync);
  }, []);

  const moving = !still && !editing;
  useEffect(() => {
    if (!moving) return;
    const t = window.setTimeout(
      () => {
        if (phase === "hold") setPhase("erase");
        else if (phase === "erase") {
          if (len > 0) setLen(len - 1);
          else setPhase("type");
        } else if (len < total) setLen(len + 1);
        else setPhase("hold");
      },
      phase === "hold" ? HOLD_MS : phase === "erase" ? ERASE_MS : len === 0 ? GAP_MS : TYPE_MS,
    );
    return () => window.clearTimeout(t);
  }, [moving, phase, len, total]);

  if (editing) {
    return (
      <>
        <span className={`block ${first}`}>
          <Editable k={k1} def={def1} />
        </span>
        <span className="block">
          <Editable k={k2} def={def2} />
          <Bar blink={false} />
        </span>
      </>
    );
  }

  const shown = moving ? len : total;
  const line1 = a.value.slice(0, shown);
  const line2 = b.value.slice(0, Math.max(0, shown - a.value.length));
  const onFirst = shown <= a.value.length && shown < total;
  return (
    <>
      <span className="sr-only">{`${a.value} ${b.value}`}</span>
      {/* 두 줄 높이는 늘 그대로 (글자가 비어도 아래 내용이 들썩이지 않게) */}
      <span aria-hidden className={`block whitespace-nowrap ${line} ${first}`}>
        {line1}
        {onFirst && <Bar blink={moving} />}
      </span>
      <span aria-hidden className={`block whitespace-nowrap ${line}`}>
        {line2}
        {!onFirst && <Bar blink={moving} />}
      </span>
    </>
  );
}

/** 제목 끝 주황 막대 (TitleBar 와 같은 모양) — 움직이는 동안은 커서처럼 깜빡임 */
function Bar({ blink }: { blink: boolean }) {
  return <span className={`ml-2 inline-block h-[0.85em] w-[3px] translate-y-[0.08em] bg-brand-500 md:w-1 ${blink ? "caret-blink" : ""}`} />;
}
