"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { forgetKept } from "../studio/made";
import { removeDesign } from "./designsClient";

/**
 * 내 디자인 지우기.
 * 2026-11-19 사용자 지적 "지우기 버튼이 너무 작고 AI 틱하게 구성, 페이지도 깜빡거린다":
 * 작은 ✕ → 빨간 "지우기" 알약으로 바뀌던 것을 쓰레기통 아이콘 버튼(40px) + 확인 창으로 바꾸고,
 * 지우면 그 칸을 바로 숨긴 뒤 목록은 뒤에서 조용히 새로 받는다(startTransition, 화면 전체를 다시 그리지 않음).
 */
const HideCtx = createContext<(() => void) | null>(null);

/** 목록 한 칸. 지우면 그 자리에서 바로 사라진다 */
export function DesignItem({ children }: { children: ReactNode }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  return (
    <HideCtx.Provider value={() => setGone(true)}>
      <li className="group relative">{children}</li>
    </HideCtx.Provider>
  );
}

export function DeleteDesignButton({ id, title }: { id: string; title?: string }) {
  const router = useRouter();
  const hide = useContext(HideCtx);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !pending && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pending]);

  async function confirm() {
    setPending(true);
    setFailed(false);
    const ok = await removeDesign(id);
    setPending(false);
    if (!ok) return setFailed(true);
    void forgetKept("cards", id);
    void forgetKept("blog", id);
    setOpen(false);
    hide?.();
    startTransition(() => router.refresh());
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="디자인 지우기"
        className="press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn text-muted hover:bg-subtle hover:text-ink"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M3.5 5.5h13M8 5.5V4h4v1.5M5.5 5.5l.8 10.5h7.4l.8-10.5M8.5 8.5v5M11.5 8.5v5" />
        </svg>
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 px-4"
          onClick={() => !pending && setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`del-${id}`}
            className="w-full max-w-[360px] rounded-panel bg-white p-6 shadow-float"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id={`del-${id}`} className="text-lg font-bold text-ink">
              디자인을 지울까요?
            </h2>
            <p className="mt-2 truncate text-sm text-muted">{title || "디자인"}</p>
            {failed && (
              <p className="mt-3 text-sm text-danger">지우지 못했어요. 다시 눌러 주세요.</p>
            )}
            <div className="mt-6 grid grid-cols-2 gap-2">
              <button
                ref={cancelRef}
                type="button"
                onClick={() => setOpen(false)}
                disabled={pending}
                className="press h-11 rounded-btn border border-line text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-60"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => void confirm()}
                disabled={pending}
                className="press h-11 rounded-btn bg-danger text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
              >
                {pending ? "지우는 중…" : "지우기"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
