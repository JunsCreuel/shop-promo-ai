"use client";

import { useState } from "react";
import { Checkbox } from "@/components/ui";

/** 관리 가게: 이 가게로 만들기 · 지우기 · 관리 서비스 이용 중 (켜야 앱 대화에서 기초 시안을 받는다) */
export function ClientActions({ id, name, paid: initial }: { id: string; name: string; paid: boolean }) {
  const [paid, setPaid] = useState(initial);
  const [busy, setBusy] = useState(false);
  const post = (method: "POST" | "DELETE" | "PATCH", url: string, body: object) => fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.ok).catch(() => false);

  async function make() {
    setBusy(true);
    if (await post("POST", "/api/clients/pick", { id })) window.location.href = "/create";
    else setBusy(false);
  }
  async function togglePaid(next: boolean) {
    setBusy(true);
    if (await post("PATCH", "/api/clients/paid", { id, paid: next })) setPaid(next);
    setBusy(false);
  }
  async function remove() {
    if (!window.confirm(`${name} 가게를 지울까요? 만든 홍보물은 내 디자인에 남아요.`)) return;
    setBusy(true);
    if (await post("DELETE", "/api/clients", { id })) window.location.href = "/admin/clients";
    else setBusy(false);
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Checkbox id="client-paid" label="관리 서비스 이용 중" checked={paid} disabled={busy} onChange={(e) => void togglePaid(e.target.checked)} />
      <button type="button" disabled={busy} onClick={make} className="press h-11 rounded-btn bg-brand-700 px-5 text-base font-bold text-white">
        이 가게로 만들기
      </button>
      <button type="button" disabled={busy} onClick={remove} className="press h-11 rounded-btn border border-line px-4 text-sm font-semibold text-danger hover:border-danger">
        가게 지우기
      </button>
    </div>
  );
}
