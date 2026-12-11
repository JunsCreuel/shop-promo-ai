"use client";

import Link from "next/link";
import { useState } from "react";

/** 만들기 화면 위: 지금 어느 관리 가게로 만드는지 (관리자만) */
export function ClientBar({ id, name }: { id: string; name: string }) {
  const [busy, setBusy] = useState(false);
  async function stop() {
    setBusy(true);
    await fetch("/api/clients/pick", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: null }),
    }).catch(() => null);
    window.location.href = `/admin/clients/${id}`;
  }
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line-soft bg-subtle px-4 py-2 text-sm">
      <span>
        <Link href={`/admin/clients/${id}`} className="font-bold underline">
          {name}
        </Link>{" "}
        가게로 만드는 중
      </span>
      <button
        type="button"
        disabled={busy}
        onClick={stop}
        className="press rounded-btn border border-line px-3 py-1 font-semibold hover:border-ink"
      >
        그만두기
      </button>
    </div>
  );
}
