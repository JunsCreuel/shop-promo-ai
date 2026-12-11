"use client";

import { useState, type FormEvent } from "react";
import { Button, Textarea } from "@/components/ui";
import { APP_MSG_MAX, APP_NAME, type AppMessage } from "@/lib/clients/app";
import { changeLines } from "@/lib/clients/proofs";
import { assetUrl } from "@/lib/clients/assetKinds";

const WHO = { owner: "사장님", promo: APP_NAME, staff: "담당자 (나)" } as const;
const when = (iso: string) =>
  new Date(iso).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** 관리 가게: 사장님 앱 대화 보기 · 담당자로 답하기. 제작 요청으로 알아들은 말에는 표시 */
export function ClientTalk({ id, initial }: { id: string; initial: AppMessage[] }) {
  const [rows, setRows] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/app/staff", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, text }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { message?: AppMessage } | null;
    if (data?.message) {
      setRows((r) => [...r, data.message!]);
      setText("");
    }
    setBusy(false);
  }
  return (
    <div className="space-y-4">
      {rows.length ? (
        <ul className="space-y-2">
          {rows.map((m) => (
            <li
              key={m.id}
              className={`rounded-card px-4 py-3 ${m.who === "owner" ? "bg-brand-50" : "bg-subtle"}`}
            >
              <p className="text-xs text-muted">
                {WHO[m.who]} · {when(m.at)}
                {m.ask && <span className="ml-2 font-bold text-brand-700">제작 요청</span>}
              </p>
              {m.photo ? (
                <a
                  href={assetUrl(id, m.photo)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 block w-fit"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- 관리자만 보는 사장님 사진 */}
                  <img
                    src={assetUrl(id, m.photo)}
                    alt="사장님이 보낸 사진"
                    className="h-40 w-40 rounded-btn object-cover"
                  />
                </a>
              ) : (
                <p className="mt-1 whitespace-pre-line text-base">{m.text}</p>
              )}
              {m.work?.map((w) => (
                <p key={w} className="mt-1 text-sm font-semibold text-brand-700">
                  {w}
                </p>
              ))}
              {m.change && (
                <p className="mt-1 text-sm text-body">
                  가게 정보 바꾸기: {changeLines(m.change).join(" · ")} (
                  {m.changeState === "done"
                    ? "바꿈"
                    : m.changeState === "no"
                      ? "그대로"
                      : "사장님 답 기다림"}
                  )
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-base text-muted">아직 대화가 없어요.</p>
      )}
      <form onSubmit={send} className="space-y-2">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={APP_MSG_MAX}
          rows={2}
          aria-label="담당자 답"
          placeholder="담당자로 답하기"
        />
        <Button type="submit" disabled={!text.trim()} loading={busy}>
          보내기
        </Button>
      </form>
    </div>
  );
}
