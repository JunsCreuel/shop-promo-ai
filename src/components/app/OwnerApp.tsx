"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { APP_MSG_MAX, APP_NAME, type AppMessage } from "@/lib/clients/app";

type Tab = "talk" | "plan" | "made" | "shop";
const TABS: Array<[Tab, string]> = [
  ["talk", "대화"],
  ["plan", "홍보 달력"],
  ["made", "받은 홍보물"],
  ["shop", "가게 정보"],
];

export type OwnerShop = { name: string; lines: Array<[string, string]> };

/** 사장님 앱: PROMO 매니저와의 대화 · 홍보 달력 · 받은 홍보물 · 가게 정보 (휴대폰 화면 기준) */
export function OwnerApp({ shop, initial }: { shop: OwnerShop; initial: AppMessage[] }) {
  const [tab, setTab] = useState<Tab>("talk");
  const [messages, setMessages] = useState(initial);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, sending, tab]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    const temp: AppMessage = { id: `temp-${Date.now()}`, who: "owner", text, at: new Date().toISOString(), ask: false };
    setMessages((m) => [...m, temp]);
    setDraft("");
    try {
      const res = await fetch("/api/app/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; messages?: AppMessage[]; message?: string } | null;
      if (!res.ok || !data?.messages) throw new Error(data?.message ?? "보내지 못했어요. 다시 시도해 주세요.");
      setMessages((m) => [...m.filter((x) => x.id !== temp.id), ...data.messages!]);
    } catch (err) {
      setMessages((m) => m.filter((x) => x.id !== temp.id));
      setDraft(text);
      setError(err instanceof Error ? err.message : "보내지 못했어요.");
    }
    setSending(false);
  }

  return (
    <div className="mx-auto flex h-dvh max-w-[560px] flex-col bg-white text-ink">
      <header className="border-b border-line-soft px-4 pb-2 pt-3">
        <p className="text-sm text-muted">{shop.name}</p>
        <h1 className="text-lg font-bold">{APP_NAME}</h1>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {tab === "talk" && (
          <ul className="space-y-3">
            {messages.map((m) => (
              <li key={m.id} className={`flex ${m.who === "owner" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[82%] whitespace-pre-line rounded-card px-4 py-3 text-base ${m.who === "owner" ? "bg-brand-50 text-ink" : "bg-subtle text-ink"}`}>
                  {m.who !== "owner" && <p className="mb-1 text-xs font-semibold text-muted">{m.who === "staff" ? "PROMO 담당자" : APP_NAME}</p>}
                  {m.text}
                </div>
              </li>
            ))}
            {sending && (
              <li className="flex justify-start">
                <div className="rounded-card bg-subtle px-4 py-3 text-base text-muted">…</div>
              </li>
            )}
          </ul>
        )}
        {tab === "talk" && <div ref={end} />}
        {tab === "plan" && <p className="text-base text-muted">준비 중이에요.</p>}
        {tab === "made" && <p className="text-base text-muted">아직 받은 홍보물이 없어요.</p>}
        {tab === "shop" && (
          <dl className="space-y-4">
            {shop.lines.map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="mt-1 whitespace-pre-line text-base">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </main>

      {tab === "talk" && (
        <form onSubmit={send} className="border-t border-line-soft px-3 py-2">
          {error && (
            <p className="px-1 pb-2 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
              }}
              maxLength={APP_MSG_MAX}
              rows={1}
              placeholder="메시지"
              aria-label="메시지"
              className="max-h-32 min-h-11 flex-1 resize-none rounded-btn border border-line px-3 py-2.5 text-base"
            />
            <button type="submit" disabled={!draft.trim() || sending} className="press h-11 shrink-0 rounded-btn bg-brand-700 px-4 text-base font-bold text-white disabled:bg-brand-300">
              보내기
            </button>
          </div>
        </form>
      )}

      <nav className="grid grid-cols-4 border-t border-line-soft">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined} className={`h-14 text-sm font-semibold ${tab === id ? "text-brand-700" : "text-muted"}`}>
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
