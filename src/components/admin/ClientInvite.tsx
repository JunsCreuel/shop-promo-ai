"use client";

import { useState } from "react";

/** 관리 가게: 사장님 앱 초대 링크 만들기 · 복사, 사장님 앱 미리 보기 */
export function ClientInvite({ id, linked, code: initial, devices = 0 }: { id: string; linked: boolean; code: string; devices?: number }) {
  const [code, setCode] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const link = code ? `${typeof window === "undefined" ? "" : window.location.origin}/app/join/${code}` : "";
  const post = (url: string, body: object) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json().catch(() => null) as Promise<{ ok?: boolean; code?: string } | null>).catch(() => null);

  async function make() {
    setBusy(true);
    const data = await post("/api/app/invite", { id });
    if (data?.code) setCode(data.code);
    setCopied(false);
    setBusy(false);
  }
  async function preview() {
    setBusy(true);
    if ((await post("/api/clients/pick", { id }))?.ok) window.open("/app", "_blank");
    setBusy(false);
  }
  async function copy() {
    await navigator.clipboard.writeText(link).catch(() => null);
    setCopied(true);
  }

  return (
    <div className="space-y-3">
      <p className="text-base">
        {linked ? "웹 사장님 계정이 연결돼 있어요." : "아직 웹 사장님 계정이 연결되지 않았어요."} 휴대폰 앱 {devices}대 연결
      </p>
      {code && (
        <p className="text-base">
          앱 연결 코드 <code className="rounded-btn bg-subtle px-2 py-1 text-base font-bold tracking-wide">{code}</code>
        </p>
      )}
      {link && (
        <div className="flex flex-wrap items-center gap-2">
          <code className="break-all rounded-btn bg-subtle px-3 py-2 text-sm">{link}</code>
          <button type="button" onClick={copy} className="press h-10 rounded-btn border border-line px-3 text-sm font-semibold hover:border-ink">
            {copied ? "복사했어요" : "복사"}
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={make} className="press h-10 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink">
          {code ? "연결 코드 새로 만들기" : "연결 코드 · 초대 링크 만들기"}
        </button>
        <button type="button" disabled={busy} onClick={preview} className="press h-10 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink">
          사장님 앱 미리 보기
        </button>
      </div>
    </div>
  );
}
