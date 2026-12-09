"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

/** 초대 코드로 가게 연결 */
export function JoinButton({ code }: { code: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function join() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/app/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
    if (res?.ok && data?.ok) return window.location.assign("/app");
    setError(data?.message ?? "연결하지 못했어요. 다시 시도해 주세요.");
    setBusy(false);
  }
  return (
    <div className="mt-6 space-y-3">
      <Button block size="lg" loading={busy} onClick={join}>
        가게 연결하기
      </Button>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
