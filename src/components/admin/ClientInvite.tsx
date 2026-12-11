"use client";

import { useState } from "react";

/** 관리 가게: 사장님 휴대폰 앱 연결 코드 만들기 · 복사, 사장님 앱 미리 보기(웹, 관리자만) */
export function ClientInvite({
  id,
  code: initial,
  reuse: initialReuse = false,
  devices = 0,
}: {
  id: string;
  code: string;
  reuse?: boolean;
  devices?: number;
}) {
  const [code, setCode] = useState(initial);
  const [reuse, setReuse] = useState(initialReuse);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const post = (url: string, body: object) =>
    fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
      .then((r) => r.json().catch(() => null) as Promise<{ ok?: boolean; code?: string } | null>)
      .catch(() => null);

  async function make(forReview = false) {
    setBusy(true);
    const data = await post("/api/app/invite", { id, reuse: forReview });
    if (data?.code) {
      setCode(data.code);
      setReuse(forReview);
    }
    setCopied(false);
    setBusy(false);
  }
  async function preview() {
    setBusy(true);
    if ((await post("/api/clients/pick", { id }))?.ok) window.open("/app", "_blank");
    setBusy(false);
  }
  async function copy() {
    await navigator.clipboard.writeText(code).catch(() => null);
    setCopied(true);
  }

  return (
    <div className="space-y-3">
      <p className="text-base">연결된 휴대폰 {devices}대</p>
      {code && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base">
            {reuse ? "심사용 연결 코드 (여러 번 씀)" : "앱 연결 코드"}
          </span>
          <code className="rounded-btn bg-subtle px-2 py-1 text-base font-bold tracking-wide">
            {code}
          </code>
          <button
            type="button"
            onClick={copy}
            className="press h-10 rounded-btn border border-line px-3 text-sm font-semibold hover:border-ink"
          >
            {copied ? "복사했어요" : "복사"}
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => make()}
          className="press h-10 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink"
        >
          {code ? "연결 코드 새로 만들기" : "앱 연결 코드 만들기"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={preview}
          className="press h-10 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink"
        >
          사장님 앱 미리 보기
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => make(true)}
          className="press h-10 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink"
        >
          스토어 심사용 코드
        </button>
      </div>
    </div>
  );
}
