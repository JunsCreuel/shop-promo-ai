"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

/** 지금 로그인을 이 컴퓨터의 PROMO 스튜디오에 넘긴다 (돌아갈 곳은 늘 이 컴퓨터 127.0.0.1) */
export function StudioConnect({ port, state, challenge, who }: { port: number; state: string; challenge: string; who: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function connect() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/studio", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ challenge }) }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { code?: string; message?: string } | null;
    if (res?.ok && body?.code) {
      window.location.assign(`http://127.0.0.1:${port}/connected?${new URLSearchParams({ code: body.code, state })}`);
      return;
    }
    setBusy(false);
    setError(body?.message ?? "연결하지 못했어요. 다시 눌러 주세요.");
  }
  return (
    <div className="max-w-md space-y-4 rounded-card border border-line-soft p-6">
      <dl className="flex justify-between gap-4 text-base">
        <dt className="text-muted">계정</dt>
        <dd className="min-w-0 break-all text-ink">{who}</dd>
      </dl>
      <Button block loading={busy} onClick={() => void connect()}>
        이 컴퓨터의 PROMO 스튜디오에 연결하기
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
