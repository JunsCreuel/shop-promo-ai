import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 1280px)";
const subscribe = (run: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", run);
  return () => m.removeEventListener("change", run);
};

/** 넓은 화면인가 (xl — 왼쪽 대화 · 오른쪽 작업 칸으로 나뉘는 폭) */
export const useWide = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
