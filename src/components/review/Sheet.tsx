"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/** 화면 키보드가 가린 높이 */
function watch(fn: () => void) {
  const v = window.visualViewport;
  v?.addEventListener("resize", fn);
  v?.addEventListener("scroll", fn);
  return () => {
    v?.removeEventListener("resize", fn);
    v?.removeEventListener("scroll", fn);
  };
}
const hiddenBelow = () => (window.visualViewport ? Math.max(0, Math.round(window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop)) : 0);

/** 아래에서 올라오는 판. 키보드가 올라오면 그 위에 앉는다 */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const below = useSyncExternalStore(watch, hiddenBelow, () => 0);
  useEffect(() => {
    const el = ref.current;
    if (open && !el?.open) el?.showModal();
    if (!open && el?.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-x-0 top-auto m-0 mx-auto w-full max-w-120 overflow-y-auto rounded-t-2xl bg-surface p-0 text-ink backdrop:bg-black/40"
      style={{ bottom: below, maxHeight: `calc(100dvh - ${below + 8}px)` }}
    >
      {open && (
        <div className="px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <div className="flex h-14 items-center justify-between">
            <h2 className="text-lg font-bold">{title}</h2>
            <button type="button" aria-label="닫기" onClick={onClose} className="press -mr-3 grid h-12 w-12 place-items-center">
              <Icon name="x" className="h-6 w-6" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
