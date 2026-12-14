"use client";

import Link from "next/link";
import { useState } from "react";
import { assetUrl } from "@/lib/clients/assetKinds";
import type { AppRequest } from "@/lib/clients/appRequests";
import { staffProofImage } from "@/lib/clients/proofs";

const FILTERS: Array<[string, string, (r: AppRequest) => boolean]> = [
  ["all", "전체", () => true],
  ["fresh", "새 요청", (r) => r.fresh],
  ["paid", "관리 서비스", (r) => r.paid],
  ["free", "무료", (r) => !r.paid],
];
const DRAFT_ANSWER = { sent: "기초 시안 보냄", approved: "기초 시안 좋아요", revise: "기초 시안 수정 요청" } as const;
const when = (iso: string) => (iso ? new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** 앱 요청 목록 (읽기만) */
export function AppRequests({ rows }: { rows: AppRequest[] }) {
  const [filter, setFilter] = useState("all");
  const shown = rows.filter(FILTERS.find(([id]) => id === filter)![2]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([id, label, match]) => (
          <button key={id} type="button" onClick={() => setFilter(id)} aria-pressed={filter === id} className={`press h-10 rounded-full border px-4 text-sm font-semibold ${filter === id ? "border-ink bg-ink text-white" : "border-line"}`}>
            {label} {rows.filter(match).length}
          </button>
        ))}
      </div>
      {!shown.length ? (
        <p className="text-base text-muted">앱에서 온 요청이 없어요.</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => (
            <RequestCard key={r.id} r={r} />
          ))}
        </ul>
      )}
    </div>
  );
}

function RequestCard({ r }: { r: AppRequest }) {
  return (
    <li className="flex gap-4 rounded-card border border-line-soft p-4">
      <div className="min-w-0 flex-1 space-y-2">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          {r.fresh && <span className="inline-flex h-6 items-center rounded-full bg-brand-700 px-2 text-xs font-bold text-white">새 요청</span>}
          <Link href={`/admin/clients/${r.clientId}`} className="text-base font-bold text-ink hover:underline">
            {r.clientName}
          </Link>
          <span className={r.paid ? "font-semibold text-brand-700" : ""}>{r.paid ? "관리 서비스" : "무료"}</span>
          <span>{when(r.at)}</span>
        </p>
        <p className="text-lg font-bold">{[r.kind, r.title].filter(Boolean).join(" · ")}</p>
        {r.said.filter((t) => t !== r.title).map((t, i) => (
          <p key={i} className="whitespace-pre-line text-base text-body">
            {t}
          </p>
        ))}
        {r.fix && <p className="rounded-btn bg-brand-50 px-3 py-2 text-base font-semibold text-brand-700">수정 요청: {r.fix}</p>}
        {r.photos.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {r.photos.map((p) => (
              <li key={p}>
                <a href={assetUrl(r.clientId, p)} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- 관리자만 보는 가게 사진 */}
                  <img src={assetUrl(r.clientId, p)} alt="사장님이 보낸 사진" className="h-16 w-16 rounded-btn object-cover" loading="lazy" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="text-muted">{[r.state, r.draft && DRAFT_ANSWER[r.draftState]].filter(Boolean).join(" · ")}</span>
          <Link href={`/admin/clients/${r.clientId}`} className="font-semibold underline">
            대화 보기
          </Link>
          {r.status !== "closed" && (
            <Link href="/admin/briefs" className="font-semibold underline">
              제작 요청에서 보기
            </Link>
          )}
        </p>
      </div>
      {r.draft && (
        <a href={staffProofImage(r.clientId, r.draft, { original: true })} target="_blank" rel="noreferrer" className="w-24 shrink-0 sm:w-32">
          {/* eslint-disable-next-line @next/next/no-img-element -- 관리자만 보는 시안 */}
          <img src={staffProofImage(r.clientId, r.draft, { original: true })} alt="기초 시안" className="w-full rounded-print bg-subtle object-contain shadow-object" loading="lazy" />
        </a>
      )}
    </li>
  );
}
