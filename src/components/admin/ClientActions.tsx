"use client";

import { useState } from "react";

/** 관리 가게: 이 가게로 만들기 · 지우기 */
export function ClientActions({ id, name }: { id: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const post = (method: "POST" | "DELETE", url: string, body: object) =>
    fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
      .then((r) => r.ok)
      .catch(() => false);

  async function make() {
    setBusy(true);
    if (await post("POST", "/api/clients/pick", { id })) window.location.href = "/create";
    else setBusy(false);
  }
  async function remove() {
    if (!window.confirm(`${name} 가게를 지울까요? 만든 홍보물은 내 디자인에 남아요.`)) return;
    setBusy(true);
    if (await post("DELETE", "/api/clients", { id })) window.location.href = "/admin/clients";
    else setBusy(false);
  }
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={make}
        className="press h-11 rounded-btn bg-brand-700 px-5 text-base font-bold text-white"
      >
        이 가게로 만들기
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={remove}
        className="press h-11 rounded-btn border border-line px-4 text-sm font-semibold text-danger hover:border-danger"
      >
        가게 지우기
      </button>
    </div>
  );
}
