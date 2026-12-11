"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * 잠깐 떴다 사라지는 알림 (예: "저장했어요").
 * 앱 맨 바깥(app/layout.tsx)에 ToastProvider 가 이미 있다. 클라이언트 컴포넌트에서:
 *   const toast = useToast();
 *   toast.show("저장했어요");            // 기본
 *   toast.show("저장하지 못했어요", "error");
 */
type ToastTone = "default" | "success" | "error";
interface ToastMessage {
  id: number;
  text: string;
  tone: ToastTone;
}
interface ToastApi {
  show: (text: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);

  const show = useCallback((text: string, tone: ToastTone = "default") => {
    const id = Date.now() + Math.random();
    setMessages((list) => [...list, { id, text, tone }]);
    setTimeout(() => setMessages((list) => list.filter((m) => m.id !== id)), 3000);
  }, []);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={cn(
              "pointer-events-auto max-w-sm rounded-xl px-4 py-3 text-[15px] font-semibold text-white shadow-lg",
              m.tone === "error" ? "bg-red-700" : m.tone === "success" ? "bg-brand-700" : "bg-ink",
            )}
          >
            {m.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast 는 ToastProvider 안에서만 쓸 수 있어요.");
  return api;
}
