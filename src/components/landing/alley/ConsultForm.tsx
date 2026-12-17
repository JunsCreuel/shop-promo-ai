"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CONSULT_LABEL } from "@/config/site";
import { LEAD_CHANNELS, LEAD_INDUSTRIES, leadNotice } from "@/lib/leads/leads";

/** 아래 줄만 있는 칸. 글자 색 · 굵기는 따로 (고르기 전 업종 칸은 옅게) */
const LINE = "block h-14 w-full rounded-none border-0 border-b-2 border-ink bg-transparent text-lg placeholder:font-normal placeholder:text-muted focus:border-brand-500 focus-visible:outline-none! aria-invalid:border-danger";
const FIELD = `${LINE} font-semibold text-ink`;
type Field = "shop" | "phone" | "industry" | "agree";
type Channel = (typeof LEAD_CHANNELS)[number];

/**
 * 첫 화면 마지막 무료 체험 신청서: 상호 또는 회사명 · 연락처 · 업종 세 칸 + 원하는 채널(고르지 않아도 됨).
 * channels = 원하는 채널 칸을 보일지 (방침 시행일 뒤, 서버가 정함 — lib/leads/leads.ts LEAD_CHANNEL_FROM).
 * 무엇을 받아 어디에 쓰고 언제까지 두는지는 동의 칸 바로 아래에 늘 보인다.
 */
export function ConsultForm({ channels = false }: { channels?: boolean }) {
  const [v, setV] = useState({ shop: "", phone: "", industry: "" });
  const [picked, setPicked] = useState<Channel[]>([]);
  const [agree, setAgree] = useState(false);
  const [bad, setBad] = useState<Field | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  if (state === "done") {
    return (
      <p className="mt-8 break-keep text-lg font-bold text-ink md:text-xl" role="status">
        잘 받았어요. 24시간 안에 연락드릴게요.
      </p>
    );
  }

  function miss(field: Field, message: string) {
    setBad(field);
    setError(message);
    document.getElementById(`consult-${field}`)?.focus();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBad(null);
    if (!v.shop.trim()) return miss("shop", "상호 또는 회사명을 적어 주세요.");
    if (!/^[\d\s-]{9,20}$/.test(v.phone.trim())) return miss("phone", "연락처를 확인해 주세요.");
    if (!v.industry) return miss("industry", "업종을 골라 주세요.");
    if (!agree) return miss("agree", "개인정보 수집·이용에 동의해 주세요.");
    setState("sending");
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "shop", shop: v.shop, phone: v.phone, industry: v.industry, channels: channels ? picked : [], agree }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (res.ok && data?.ok) return setState("done");
      setError(data?.message ?? "신청하지 못했어요. 다시 시도해 주세요.");
    } catch {
      setError("인터넷 연결을 확인해 주세요.");
    }
    setState("idle");
  }

  // 빠진 값은 그 칸 바로 아래에서, 보내지 못했을 때는 버튼 위에서 알린다 (적은 값은 그대로)
  const alert = error && (
    <p className="mt-2 text-sm font-semibold text-danger" role="alert">
      {error}
    </p>
  );
  return (
    <form onSubmit={submit} noValidate className="mt-6 md:mt-10">
      <label htmlFor="consult-shop" className="sr-only">
        상호 또는 회사명
      </label>
      <input id="consult-shop" className={FIELD} placeholder="상호 또는 회사명" maxLength={40} autoComplete="organization" value={v.shop} aria-invalid={bad === "shop"} onChange={(e) => setV((x) => ({ ...x, shop: e.target.value }))} />
      {bad === "shop" && alert}
      <label htmlFor="consult-phone" className="sr-only">
        연락처
      </label>
      <input id="consult-phone" className={`${FIELD} mt-3`} placeholder="연락처" maxLength={20} inputMode="tel" autoComplete="tel" value={v.phone} aria-invalid={bad === "phone"} onChange={(e) => setV((x) => ({ ...x, phone: e.target.value }))} />
      {bad === "phone" && alert}
      <label htmlFor="consult-industry" className="sr-only">
        업종
      </label>
      <div className="relative mt-3">
        <select id="consult-industry" className={`${LINE} cursor-pointer appearance-none pr-8 ${v.industry ? "font-semibold text-ink" : "font-normal text-muted"}`} value={v.industry} aria-invalid={bad === "industry"} onChange={(e) => setV((x) => ({ ...x, industry: e.target.value }))}>
          <option value="">업종</option>
          {LEAD_INDUSTRIES.map((x) => (
            <option key={x} value={x} className="text-ink">
              {x}
            </option>
          ))}
        </select>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute right-1 top-1/2 h-4 w-4 -translate-y-1/2 text-ink" aria-hidden>
          <path d="M3 6l5 5 5-5" />
        </svg>
      </div>
      {bad === "industry" && alert}
      {channels && (
        <fieldset className="mt-5">
          <legend className="text-sm font-semibold text-muted">원하는 채널 (선택)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {LEAD_CHANNELS.map((c) => {
              const on = picked.includes(c);
              return (
                <button key={c} type="button" aria-pressed={on} onClick={() => setPicked((xs) => (on ? xs.filter((x) => x !== c) : [...xs, c]))} className={`press h-11 rounded-full border px-4 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`}>
                  {c}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <label htmlFor="consult-agree" className="mt-5 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
        <input id="consult-agree" type="checkbox" checked={agree} aria-invalid={bad === "agree"} aria-describedby="consult-keep" onChange={(e) => setAgree(e.target.checked)} className="h-5 w-5 shrink-0 accent-ink" />
        [필수] 개인정보 수집·이용 동의
      </label>
      <div id="consult-keep" className="break-keep text-xs leading-5 text-muted">
        <dl className="grid grid-cols-[4rem_1fr] gap-x-2">
          {leadNotice(channels).map((r) => (
            <div key={r.label} className="contents">
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-1">
          <Link href="/privacy" className="underline">
            개인정보처리방침
          </Link>
        </p>
      </div>
      {bad === "agree" && alert}
      {!bad && alert}
      <button type="submit" disabled={state === "sending"} className="press mt-5 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand-500 px-9 text-lg font-bold text-ink hover:bg-brand-400 disabled:opacity-60 md:w-auto">
        {state === "sending" ? "보내는 중" : CONSULT_LABEL}
        <Arrow />
      </button>
    </form>
  );
}

/** 신청 버튼의 오른쪽 위 화살표 */
export function Arrow({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 13L13 3M5 3h8v8" />
    </svg>
  );
}
