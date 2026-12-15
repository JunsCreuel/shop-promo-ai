"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { LEAD_KEEP } from "@/lib/leads/leads";

const FIELD = "block h-14 w-full rounded-none border-0 border-b-2 border-ink bg-transparent text-lg font-semibold text-ink placeholder:font-normal placeholder:text-faint focus:border-brand-500 focus-visible:outline-none! aria-invalid:border-danger";
type Field = "shop" | "phone" | "agree";

/** 첫 화면 마지막 상담 신청서: 가게 이름 · 연락처 두 칸. 업종 · 지역은 연락할 때 묻는다 */
export function ConsultForm() {
  const [v, setV] = useState({ shop: "", phone: "" });
  const [agree, setAgree] = useState(false);
  const [bad, setBad] = useState<Field | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  if (state === "done") {
    return (
      <p className="mt-8 text-lg font-bold text-ink md:text-xl" role="status">
        잘 받았어요, 연락드릴게요!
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
    if (!v.shop.trim()) return miss("shop", "가게 이름을 적어 주세요.");
    if (!/^[\d\s-]{9,20}$/.test(v.phone.trim())) return miss("phone", "연락처를 확인해 주세요.");
    if (!agree) return miss("agree", "개인정보 수집·이용에 동의해 주세요.");
    setState("sending");
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "shop", shop: v.shop, phone: v.phone, agree }) });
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
        가게 이름
      </label>
      <input id="consult-shop" className={FIELD} placeholder="가게 이름" maxLength={40} autoComplete="organization" value={v.shop} aria-invalid={bad === "shop"} onChange={(e) => setV((x) => ({ ...x, shop: e.target.value }))} />
      {bad === "shop" && alert}
      <label htmlFor="consult-phone" className="sr-only">
        연락처
      </label>
      <input id="consult-phone" className={`${FIELD} mt-3`} placeholder="연락처" maxLength={20} inputMode="tel" autoComplete="tel" value={v.phone} aria-invalid={bad === "phone"} onChange={(e) => setV((x) => ({ ...x, phone: e.target.value }))} />
      {bad === "phone" && alert}
      <div className="mt-4 flex min-h-11 items-center gap-2">
        <label htmlFor="consult-agree" className="flex cursor-pointer items-center gap-2 py-2.5 text-sm font-semibold text-ink">
          <input id="consult-agree" type="checkbox" checked={agree} aria-invalid={bad === "agree"} onChange={(e) => setAgree(e.target.checked)} className="h-5 w-5 shrink-0 accent-ink" />
          [필수] 개인정보 수집·이용 동의
        </label>
        <details className="relative ml-auto">
          <summary className="flex h-11 cursor-pointer list-none items-center px-1 text-sm font-semibold text-muted">자세히</summary>
          <p className="absolute bottom-full right-0 z-10 w-64 rounded-card border border-line-soft bg-white p-4 text-sm text-body shadow-float">
            가게 이름, 연락처를 상담 연락에 씁니다. 보관: {LEAD_KEEP}.{" "}
            <Link href="/privacy" className="underline">
              개인정보처리방침
            </Link>
          </p>
        </details>
      </div>
      {bad === "agree" && alert}
      {!bad && alert}
      <button type="submit" disabled={state === "sending"} className="press mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full md:w-auto bg-ink px-9 text-lg font-bold text-white hover:bg-black disabled:opacity-60">
        {state === "sending" ? "보내는 중" : "상담 신청"}
        <Arrow />
      </button>
    </form>
  );
}

/** 상담 신청 버튼의 오른쪽 위 화살표 */
export function Arrow({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 13L13 3M5 3h8v8" />
    </svg>
  );
}
