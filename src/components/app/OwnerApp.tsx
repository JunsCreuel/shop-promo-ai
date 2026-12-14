"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { APP_MSG_MAX, APP_NAME, type AppMessage } from "@/lib/clients/app";
import type { Plan, PlanItem, PlanStatus } from "@/lib/clients/plan";
import { changeLines, proofImage, type AppProof } from "@/lib/clients/proofs";

/** 기초 시안은 워터마크본이라 다운로드 대신 마무리 중이라고 알린다 */
const DRAFT_STATE = { sent: "기초 시안", approved: "디자이너 마무리 중", revise: "수정 요청함" } as const;
const PROOF_STATE = { sent: "확인 대기", approved: "확정", revise: "수정 요청함" } as const;

/** 시안 카드 (대화 · 받은 홍보물 탭이 같이 씀) */
function ProofCard({ p, busy, onOk, onFix }: { p: AppProof; busy: boolean; onOk: () => void; onFix: () => void }) {
  return (
    <div className="w-full overflow-hidden rounded-card border border-line-soft bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={proofImage(p.id)} alt={p.title} className="w-full bg-subtle object-contain" loading="lazy" />
      <div className="space-y-2 p-3">
        <p className="text-sm text-muted">{(p.stage === "draft" ? DRAFT_STATE : PROOF_STATE)[p.status]}</p>
        <p className="text-base font-bold">{p.title}</p>
        {p.status === "revise" && p.note && <p className="text-sm text-body">{p.note}</p>}
        {p.status === "approved" && p.stage === "final" ? (
          <a href={proofImage(p.id, true)} className="press flex h-10 items-center justify-center rounded-btn bg-brand-700 text-sm font-bold text-white">
            다운로드
          </a>
        ) : p.status === "sent" ? (
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={onOk} className="press h-10 flex-1 rounded-btn bg-brand-700 text-sm font-bold text-white">
              좋아요
            </button>
            <button type="button" disabled={busy} onClick={onFix} className="press h-10 flex-1 rounded-btn border border-line text-sm font-semibold">
              고쳐 주세요
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

type Tab = "talk" | "plan" | "made" | "shop";
const TABS: Array<[Tab, string]> = [
  ["talk", "대화"],
  ["plan", "홍보 달력"],
  ["made", "받은 홍보물"],
  ["shop", "가게 정보"],
];

export type OwnerShop = { name: string; lines: Array<[string, string]> };

/** 사장님 앱: PROMO 매니저와의 대화 · 홍보 달력 · 받은 홍보물 · 가게 정보 (휴대폰 화면 기준) */
export function OwnerApp({ shop, initial, initialPlan, initialProofs }: { shop: OwnerShop; initial: AppMessage[]; initialPlan: Plan | null; initialProofs: AppProof[] }) {
  const router = useRouter();
  const [proofs, setProofs] = useState(initialProofs);
  const [about, setAbout] = useState<AppProof | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [plan, setPlan] = useState<Plan | null>(initialPlan);
  const [planBusy, setPlanBusy] = useState<string | null>(null);
  const [planError, setPlanError] = useState("");
  const [tab, setTab] = useState<Tab>("talk");
  const [messages, setMessages] = useState(initial);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, sending, tab]);

  async function call<T>(method: "POST" | "PATCH", body: object): Promise<T | null> {
    const res = await fetch("/api/app/plan", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as (T & { message?: string }) | null;
    if (!res?.ok) {
      setPlanError(data?.message ?? "다시 시도해 주세요.");
      return null;
    }
    return data;
  }
  async function askPlan() {
    setPlanBusy("make");
    setPlanError("");
    const data = await call<{ plan: Plan }>("POST", {});
    if (data?.plan) setPlan(data.plan);
    setPlanBusy(null);
  }
  async function mark(item: PlanItem, status: PlanStatus) {
    setPlanBusy(item.id);
    setPlanError("");
    const data = await call<{ item: PlanItem; messages: AppMessage[] }>("PATCH", { id: item.id, status });
    if (data?.item) {
      setPlan((p) => (p ? { ...p, items: p.items.map((x) => (x.id === item.id ? data.item : x)) } : p));
      if (data.messages.length) setMessages((m) => [...m, ...data.messages]);
    }
    setPlanBusy(null);
  }

  const mergeProofs = (rows: AppProof[]) => setProofs((ps) => ps.map((p) => rows.find((r) => r.id === p.id) ?? p));

  async function approve(p: AppProof) {
    setBusyId(p.id);
    setError("");
    const res = await fetch("/api/app/proofs", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: p.id }) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { proof?: AppProof; messages?: AppMessage[]; message?: string } | null;
    if (data?.proof) {
      mergeProofs([data.proof]);
      setMessages((m) => [...m, ...(data.messages ?? [])]);
    } else setError(data?.message ?? "다시 시도해 주세요.");
    setBusyId(null);
  }
  function fix(p: AppProof) {
    setAbout(p);
    setTab("talk");
    window.setTimeout(() => input.current?.focus(), 50);
  }
  async function answerChange(m: AppMessage, ok: boolean) {
    setBusyId(m.id);
    const res = await fetch("/api/app/shop", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: m.id, ok }) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { message?: AppMessage } | null;
    if (data?.message) {
      setMessages((rows) => rows.map((x) => (x.id === m.id ? data.message! : x)));
      if (ok) router.refresh();
    }
    setBusyId(null);
  }

  async function answerCard(m: AppMessage, actionId: string, ok: boolean) {
    setBusyId(`${m.id}:${actionId}`);
    setError("");
    const res = await fetch("/api/app/agent/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ actionId, ok, message: m.id }) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { messages?: AppMessage[]; proofs?: AppProof[]; message?: string } | null;
    if (data?.messages) {
      const [card, ...rest] = data.messages;
      setMessages((rows) => [...rows.map((x) => (card && x.id === card.id ? card : x)), ...rest.filter((r) => r.id !== card?.id)]);
      // 새로 나온 시안은 목록 앞에 붙인다 (mergeProofs 는 있던 시안만 바꾼다)
      const fresh = data.proofs ?? [];
      if (fresh.length) setProofs((ps) => [...fresh.filter((f) => !ps.some((p) => p.id === f.id)), ...ps.map((p) => fresh.find((f) => f.id === p.id) ?? p)]);
    } else setError(data?.message ?? "다시 시도해 주세요.");
    setBusyId(null);
  }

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
      const res = await fetch("/api/app/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, ...(about ? { proof: about.id } : {}) }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; messages?: AppMessage[]; proofs?: AppProof[]; message?: string } | null;
      if (!res.ok || !data?.messages) throw new Error(data?.message ?? "보내지 못했어요. 다시 시도해 주세요.");
      setMessages((m) => [...m.filter((x) => x.id !== temp.id), ...data.messages!]);
      if (data.proofs?.length) mergeProofs(data.proofs);
      setAbout(null);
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
                <div className={`max-w-[82%] space-y-2 ${m.who === "owner" ? "items-end" : ""}`}>
                  <div className={`whitespace-pre-line rounded-card px-4 py-3 text-base ${m.who === "owner" ? "bg-brand-50 text-ink" : "bg-subtle text-ink"}`}>
                    {m.who !== "owner" && <p className="mb-1 text-xs font-semibold text-muted">{m.who === "staff" ? "PROMO 담당자" : APP_NAME}</p>}
                    {m.text}
                  </div>
                  {m.who !== "owner" &&
                    proofs
                      .filter((p) => p.id === m.proof)
                      .map((p) => <ProofCard key={p.id} p={p} busy={busyId === p.id} onOk={() => approve(p)} onFix={() => fix(p)} />)}
                  {m.who !== "owner" && m.draft && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/app/agent/draft/${m.draft}`} alt="관리자 시험 시안" className="w-full rounded-card bg-subtle object-contain" loading="lazy" />
                      <a href={`/api/app/agent/draft/${m.draft}?original=1`} target="_blank" rel="noreferrer" className="text-sm font-semibold underline">
                        원본 보기
                      </a>
                    </>
                  )}
                  {m.actions?.map((a) => (
                    <div key={a.id} className="rounded-card border border-line-soft bg-white p-3">
                      <p className="text-base font-semibold">{a.title}</p>
                      {a.state === "pending" ? (
                        <div className="mt-3 flex gap-2">
                          <button type="button" disabled={busyId === `${m.id}:${a.id}`} onClick={() => answerCard(m, a.id, true)} className="press h-10 flex-1 rounded-btn bg-brand-700 text-sm font-bold text-white disabled:bg-brand-300">
                            {busyId === `${m.id}:${a.id}` ? "하는 중…" : "좋아요"}
                          </button>
                          <button type="button" disabled={busyId === `${m.id}:${a.id}`} onClick={() => answerCard(m, a.id, false)} className="press h-10 flex-1 rounded-btn border border-line text-sm font-semibold">
                            안 할게요
                          </button>
                        </div>
                      ) : (
                        <p className="mt-2 text-sm text-muted">{a.state === "done" ? "진행했어요." : "하지 않았어요."}</p>
                      )}
                    </div>
                  ))}
                  {m.change && (
                    <div className="rounded-card border border-line-soft bg-white p-3">
                      <ul className="space-y-1 text-base font-semibold">
                        {changeLines(m.change).map((l) => (
                          <li key={l}>{l}</li>
                        ))}
                      </ul>
                      {m.changeState === "pending" ? (
                        <div className="mt-3 flex gap-2">
                          <button type="button" disabled={busyId === m.id} onClick={() => answerChange(m, true)} className="press h-10 flex-1 rounded-btn bg-brand-700 text-sm font-bold text-white">
                            바꾸기
                          </button>
                          <button type="button" disabled={busyId === m.id} onClick={() => answerChange(m, false)} className="press h-10 flex-1 rounded-btn border border-line text-sm font-semibold">
                            그대로 두기
                          </button>
                        </div>
                      ) : (
                        <p className="mt-2 text-sm text-muted">{m.changeState === "done" ? "가게 정보를 바꿨어요." : "그대로 뒀어요."}</p>
                      )}
                    </div>
                  )}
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
        {tab === "plan" && (
          <div className="space-y-3">
            <h2 className="text-lg font-bold">이번 달 홍보</h2>
            {!plan?.items.length ? (
              <button type="button" onClick={askPlan} disabled={planBusy === "make"} className="press h-12 w-full rounded-btn bg-brand-700 text-base font-bold text-white disabled:bg-brand-300">
                {planBusy === "make" ? "PROMO 매니저가 정리하는 중…" : "이번 달 홍보 제안 받기"}
              </button>
            ) : (
              <ul className="space-y-3">
                {plan.items.map((it) => (
                  <li key={it.id} className={`rounded-card border border-line-soft p-4 ${it.status === "skipped" ? "opacity-50" : ""}`}>
                    <p className="text-sm text-muted">
                      {it.when} · {it.kind}
                    </p>
                    <p className="mt-1 text-base font-bold">{it.title}</p>
                    {it.why && <p className="mt-1 text-sm text-body">{it.why}</p>}
                    <div className="mt-3 flex gap-2">
                      {it.status === "approved" ? (
                        <span className="text-sm font-bold text-brand-700">진행 요청함</span>
                      ) : it.status === "skipped" ? (
                        <button type="button" disabled={planBusy === it.id} onClick={() => mark(it, "suggested")} className="text-sm font-semibold text-body underline">
                          다시 보기
                        </button>
                      ) : (
                        <>
                          <button type="button" disabled={planBusy === it.id} onClick={() => mark(it, "approved")} className="press h-10 rounded-btn bg-brand-700 px-4 text-sm font-bold text-white">
                            좋아요
                          </button>
                          <button type="button" disabled={planBusy === it.id} onClick={() => mark(it, "skipped")} className="press h-10 rounded-btn border border-line px-4 text-sm font-semibold">
                            다음에
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {planError && (
              <p className="text-sm text-danger" role="alert">
                {planError}
              </p>
            )}
          </div>
        )}
        {tab === "made" &&
          (proofs.length ? (
            <ul className="space-y-4">
              {proofs.map((p) => (
                <li key={p.id}>
                  <ProofCard p={p} busy={busyId === p.id} onOk={() => approve(p)} onFix={() => fix(p)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-base text-muted">아직 받은 홍보물이 없어요.</p>
          ))}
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
          {about && (
            <div className="flex items-center gap-2 px-1 pb-2 text-sm">
              <span className="min-w-0 flex-1 truncate text-body">{about.title} 시안을 어떻게 고칠까요?</span>
              <button type="button" onClick={() => setAbout(null)} className="font-semibold text-muted underline">
                취소
              </button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              ref={input}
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
