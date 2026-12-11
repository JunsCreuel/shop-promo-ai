"use client";

import Link from "next/link";
import { useState } from "react";
import { proofImage, type AppProof } from "@/lib/clients/proofs";
import type { ClientDesign } from "@/lib/clients/store";

const STATE = { sent: "확인 대기", approved: "확정", revise: "수정 요청" } as const;
const adminImage = (client: string, id: string) => `${proofImage(id)}?client=${client}`;

/** 관리 가게: 만든 홍보물에서 시안을 골라 사장님 앱으로 보내기 · 보낸 시안과 사장님 답 */
export function ClientProofs({
  id,
  designs,
  initial,
  jobs = [],
}: {
  id: string;
  designs: ClientDesign[];
  initial: AppProof[];
  /** 담당자가 만들고 있는 제작 요청 (오래된 것이 앞) */ jobs?: Array<{
    id: string;
    title: string;
  }>;
}) {
  const [proofs, setProofs] = useState(initial);
  const [job, setJob] = useState(jobs[0]?.id ?? "");
  const [open, setOpen] = useState<string | null>(null);
  const [slots, setSlots] = useState<Array<{ slot: number; src: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(design: string) {
    setOpen(design);
    setSlots([]);
    setError("");
    const res = await fetch(`/api/app/proofs?design=${design}`).catch(() => null);
    const data = (await res?.json().catch(() => null)) as {
      slots?: Array<{ slot: number; src: string }>;
      message?: string;
    } | null;
    if (data?.slots?.length) setSlots(data.slots);
    else setError(data?.message ?? "보낼 시안 그림이 없어요.");
  }
  async function send(design: string, slot: number) {
    setBusy(true);
    setError("");
    const res = await fetch("/api/app/proofs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client: id, design, slot, brief: job }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as {
      proof?: AppProof;
      message?: string;
    } | null;
    if (data?.proof) {
      setProofs((p) => [data.proof!, ...p]);
      setOpen(null);
    } else setError(data?.message ?? "보내지 못했어요.");
    setBusy(false);
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl font-bold">보낸 시안 {proofs.length ? proofs.length : ""}</h2>
        {proofs.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {proofs.map((p) => (
              <li key={p.id} className="space-y-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={adminImage(id, p.id)}
                  alt={p.title}
                  className="aspect-square w-full rounded-print bg-subtle object-contain shadow-object"
                  loading="lazy"
                />
                <p className="truncate text-sm font-semibold">{p.title}</p>
                <p
                  className={`text-sm font-bold ${p.status === "revise" ? "text-brand-700" : "text-muted"}`}
                >
                  {STATE[p.status]}
                </p>
                {p.status === "revise" && p.note && <p className="text-sm text-body">{p.note}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-base text-muted">아직 보낸 시안이 없어요.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">만든 홍보물 {designs.length ? designs.length : ""}</h2>
        {jobs.length > 0 && (
          <label className="flex flex-wrap items-center gap-2 text-base">
            <span className="text-sm text-muted">보낼 시안의 제작 요청</span>
            <select
              value={job}
              onChange={(e) => setJob(e.target.value)}
              className="h-11 rounded-btn border border-line bg-white px-3 text-base"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
              <option value="">제작 요청 없이</option>
            </select>
          </label>
        )}
        {designs.length ? (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {designs.map((d) => (
              <li key={d.id} className="space-y-1">
                <Link href={`/designs/${d.id}`} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {d.thumb ? (
                    <img
                      src={d.thumb}
                      alt={d.title}
                      className="aspect-square w-full rounded-print object-cover shadow-object"
                    />
                  ) : (
                    <div className="aspect-square w-full rounded-print bg-subtle" />
                  )}
                  <p className="mt-1 truncate text-sm">{d.title}</p>
                </Link>
                <button
                  type="button"
                  onClick={() => pick(d.id)}
                  className="text-sm font-semibold text-brand-700 underline"
                >
                  사장님께 보내기
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-base text-muted">아직 만든 홍보물이 없어요.</p>
        )}
        {open && (
          <div className="space-y-3 rounded-card border border-line-soft p-4">
            <p className="text-base font-semibold">보낼 시안을 고르세요</p>
            {slots.length > 0 && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {slots.map((s) => (
                  <li key={s.slot}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => send(open, s.slot)}
                      className="block w-full"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={s.src}
                        alt={`시안 ${s.slot + 1}`}
                        className="w-full rounded-print bg-subtle object-contain shadow-object"
                      />
                      <span className="mt-1 block text-sm font-semibold">
                        시안 {s.slot + 1} 보내기
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {error && (
              <p className="text-sm text-danger" role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="text-sm font-semibold text-muted underline"
            >
              닫기
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
