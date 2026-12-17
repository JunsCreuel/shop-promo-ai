"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { BLANK, type BridgeCommand, type BridgeState, type PromoHost } from "@/lib/studio/bridge";

declare global {
  interface Window {
    /** 프로그램의 포스터 화면 안에서만 있다 (desktop/site-preload.cjs) */
    promoHost?: PromoHost;
  }
}

const still = () => () => undefined;
/** 프로그램 오른쪽 칸에 들어간 화면인지. 그림과 주 버튼은 프로그램이 보여 준다 */
export const useColumn = () => useSyncExternalStore(still, () => Boolean(window.promoHost), () => false);

type Part = "chat" | "make" | "results";
const parts: Partial<Record<Part, Partial<BridgeState>>> = {};
let last = "";
let timer = 0;
function send() {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    const state: BridgeState = { ...BLANK, ...parts.chat, ...parts.make, ...parts.results };
    const text = JSON.stringify(state);
    if (text === last) return;
    last = text;
    window.promoHost?.post(state);
  }, 0);
}
/** 지금 상태를 프로그램에 알린다. 같은 상태는 다시 보내지 않는다 */
export function useReport(part: Part, state: Partial<BridgeState>) {
  useEffect(() => {
    if (!window.promoHost) return;
    parts[part] = state;
    send();
  });
  useEffect(
    () => () => {
      delete parts[part];
      send();
    },
    [part],
  );
}
/** 프로그램에서 누른 일 */
export function useCommand(fn: (cmd: BridgeCommand) => void) {
  const now = useRef(fn);
  useEffect(() => {
    now.current = fn;
  });
  useEffect(() => window.promoHost?.on((cmd) => now.current(cmd)), []);
}

/** 프로그램 오른쪽 칸의 색과 글 크기 (globals.css .studio-column) */
export function StudioColumn() {
  const on = useColumn();
  useEffect(() => {
    if (!on) return;
    document.documentElement.classList.add("studio-column");
    return () => document.documentElement.classList.remove("studio-column");
  }, [on]);
  return null;
}
