"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { passOn } from "@/components/auto-banner/agent/arrows";
import Link from "next/link";
import { assetUrl } from "@/lib/clients/assetKinds";
import { staffProofImage } from "@/lib/clients/proofs";
import { BRIEF_STATE, briefOrder, summaryLines, talkText, type BriefRow, type BriefStatus } from "@/lib/clients/briefs";

const FILTERS: Array<[string, string]> = [
  ["review", "대표 확인 대기"],
  ["mine", "내게 온 제작"],
  ["assigned", "제작 중 전체"],
  ["sent", "시안 보냄"],
  ["talking", "정리 중"],
];
const DRAFT_ANSWER = { sent: "사장님 확인 전", approved: "사장님이 좋아요를 눌렀어요", revise: "사장님이 고쳐 달라고 했어요" } as const;
const when = (iso: string) => (iso ? new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** 제작 요청 목록: 정리본 · 전체 대화 · 담당자에게 전달 · 이 가게로 만들기 · 시안 보냄 */
export function BriefDesk({ rows: initial, staff, me }: { rows: BriefRow[]; staff: string[]; me: string }) {
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState(initial.some((r) => r.status === "review") ? "review" : "mine");
  const shown = rows.filter((r) => (filter === "mine" ? r.status === "assigned" && r.assignee === me : r.status === filter));
  return (
    <div className="space-y-4">
      <div className="-mx-1 flex gap-1 overflow-x-auto border-b border-line-soft px-1 [scrollbar-width:none]" role="group" aria-label="제작 요청 상태">
        {FILTERS.map(([id, label]) => {
          const n = rows.filter((r) => (id === "mine" ? r.status === "assigned" && r.assignee === me : r.status === id)).length;
          return (
            <button key={id} type="button" onClick={() => setFilter(id)} aria-pressed={filter === id} className={`press inline-flex h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-semibold ${filter === id ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}>
              {label}<span className={`rounded-btn px-1.5 py-0.5 text-xs tabular-nums ${filter === id ? "bg-ink text-white" : "bg-subtle text-muted"}`}>{n}</span>
            </button>
          );
        })}
      </div>
      {!shown.length ? (
        <p className="py-10 text-center text-base text-muted">없어요.</p>
      ) : (
        <ul className="space-y-4">
          {shown.map((r) => (
            <BriefCard key={r.id} row={r} staff={staff} me={me} onChange={(b) => setRows((all) => all.map((x) => (x.id === b.id ? { ...x, ...b } : x)))} />
          ))}
        </ul>
      )}
    </div>
  );
}

function BriefCard({ row, staff, me, onChange }: { row: BriefRow; staff: string[]; me: string; onChange: (b: Partial<BriefRow> & { id: string }) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [assignee, setAssignee] = useState(row.assignee || (staff.includes(me) ? me : (staff[0] ?? "")));
  const [memo, setMemo] = useState(row.memo);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const s = row.summary;

  async function act(action: "assign" | "sent" | "close" | "reopen") {
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/briefs", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ client: row.clientId, id: row.id, action, ...(action === "assign" ? { assignee, memo } : {}) }) }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { brief?: { status: BriefStatus; assignee: string; memo: string }; message?: string } | null;
    if (res?.ok && data?.brief) onChange({ id: row.id, ...data.brief });
    else setError(data?.message ?? "다시 시도해 주세요.");
    setBusy(false);
  }
  async function make() {
    setBusy(true);
    const ok = await fetch("/api/clients/pick", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: row.clientId }) }).then((r) => r.ok).catch(() => false);
    if (!ok) return setBusy(false);
    // 정리본을 만들기 대화의 첫 부탁으로 건넨다 (같은 탭 화면 이동 동안만, arrows.ts)
    // 정리본이 없으면(맡기기 전에 넘긴 주문서) 사장님 말을 그대로
    const said = row.talk.filter((l) => l.who === "owner" && l.text !== "사진을 보냈어요.").map((l) => l.text).join(" / ");
    if (s || said) passOn("promo", s ? briefOrder(s, row.memo) : said, row.photos.map((ph) => assetUrl(row.clientId, ph)));
    router.push("/create");
  }
  async function sendFinished(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("client", row.clientId);
    form.set("brief", row.id);
    form.set("file", file);
    const res = await fetch("/api/admin/finished", { method: "POST", body: form }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
    if (data?.ok) onChange({ id: row.id, status: "sent", fix: "" });
    else setError(data?.message ?? "보내지 못했어요.");
    setBusy(false);
  }
  async function copy() {
    const text = [`[${row.clientName}] 홍보물 주문서`, ...(s ? summaryLines(s).map(([k, v]) => `${k}: ${v}`) : []), ...(row.memo ? [`대표 메모: ${row.memo}`] : []), "", "— 전체 대화 —", talkText(row.talk)].join("\n");
    await navigator.clipboard.writeText(text).catch(() => null);
    setCopied(true);
  }

  return (
    <li className="space-y-4 rounded-card border border-line-soft bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Link href={`/admin/clients/${row.clientId}`} className="text-lg font-bold hover:underline">
          {row.clientName}
        </Link>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className="rounded-btn bg-subtle px-2 py-1 font-semibold text-ink">{BRIEF_STATE[row.status]}</span>
          <span>{when(row.submittedAt || row.createdAt)}{row.assignee && ` · ${row.assignee}`}</span>
        </div>
      </div>
      {row.from && <p className="text-sm text-muted">{row.draft ? row.from : `홍보 달력 제안: ${row.from}`}</p>}
      {row.fix && (row.status === "assigned" || row.draft) && <p className="rounded-btn bg-brand-50 px-3 py-2 text-base font-semibold text-brand-700">사장님 수정 요청: {row.fix}</p>}
      {s && (
        <dl className="grid gap-x-4 gap-y-3 rounded-card bg-subtle p-4 text-base sm:grid-cols-2">
          {summaryLines(s).map(([k, v]) => (
            <div key={k} className={`min-w-0 ${k === "제목" ? "sm:col-span-2" : ""}`}>
              <dt className="text-sm text-muted">{k}</dt>
              <dd className={`mt-1 break-words ${k === "제목" ? "text-lg font-bold leading-snug" : "leading-relaxed"}`}>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {row.draft && (
        <div className="space-y-2">
          <p className="text-base font-semibold">기초 시안 · {DRAFT_ANSWER[row.draftState]}</p>
          <ul className="flex flex-wrap gap-3">
            {([["워터마크본", false], ["원본", true]] as const).map(([label, original]) => (
              <li key={label} className="w-40 space-y-1">
                {/* eslint-disable-next-line @next/next/no-img-element -- 관리자만 보는 시안 */}
                <img src={staffProofImage(row.clientId, row.draft, { original })} alt={`기초 시안 ${label}`} className="w-full rounded-print bg-subtle object-contain shadow-object" loading="lazy" />
                <a href={staffProofImage(row.clientId, row.draft, { original, download: true })} className="text-sm font-semibold underline">
                  {label} 다운로드
                </a>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">가게 로고{!row.logos.length && ": 받은 로고가 없어요"}</p>
          {row.logos.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {row.logos.map((l) => (
                <li key={l}>
                  <a href={assetUrl(row.clientId, l)} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- 관리자만 보는 로고 */}
                    <img src={assetUrl(row.clientId, l)} alt="가게 로고" className="h-16 w-16 rounded-btn border border-line-soft bg-subtle object-contain p-1" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {row.photos.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="사장님이 보낸 사진">
          {row.photos.map((p) => (
            <li key={p}>
              <a href={assetUrl(row.clientId, p)} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- 관리자만 보는 사장님 사진 */}
                <img src={assetUrl(row.clientId, p)} alt="" className="h-24 w-24 rounded-btn object-cover" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {row.memo && row.status !== "review" && <p className="text-base">대표 메모: {row.memo}</p>}
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="press inline-flex min-h-11 items-center rounded-btn px-2 text-sm font-semibold text-body hover:bg-subtle">
        {open ? "전체 대화 접기" : `전체 대화 보기 (${row.talk.length})`}
      </button>
      {open && (
        <ol className="space-y-3 rounded-card bg-subtle p-4">
          {row.talk.map((l, i) => (
            <li key={i} className="text-base">
              <span className="mr-2 text-sm font-semibold text-muted">{l.who === "owner" ? "사장님" : "PROMO 매니저"}</span>
              {l.text}
            </li>
          ))}
        </ol>
      )}

      {row.status === "review" && (
        <div className="space-y-3 border-t border-line-soft pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm text-muted" htmlFor={`as-${row.id}`}>
              담당자
            </label>
            <select id={`as-${row.id}`} value={assignee} onChange={(e) => setAssignee(e.target.value)} className="h-10 rounded-btn border border-line px-2 text-base">
              {staff.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </div>
          <textarea value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={300} rows={2} placeholder="담당자에게 남길 말" aria-label="담당자에게 남길 말" className="w-full rounded-btn border border-line p-2 text-base" />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !assignee} onClick={() => act("assign")} className="press h-11 rounded-btn bg-brand-700 px-5 text-base font-bold text-white">
              담당자에게 전달
            </button>
            <button type="button" disabled={busy} onClick={() => act("close")} className="press h-11 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink">
              닫기
            </button>
          </div>
        </div>
      )}
      {row.status === "assigned" && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line-soft pt-4">
          <button type="button" disabled={busy} onClick={make} className="press h-11 rounded-btn bg-brand-700 px-5 text-base font-bold text-white">
            이 주문서로 만들기
          </button>
          <label className={`press flex h-11 cursor-pointer items-center rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink ${busy ? "pointer-events-none opacity-50" : ""}`}>
            완성본 올려 보내기
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={(e) => { void sendFinished(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <button type="button" onClick={copy} className="press h-11 rounded-btn px-3 text-sm font-semibold text-body hover:bg-subtle">
            {copied ? "복사했어요" : "주문서 복사"}
          </button>
          <button type="button" disabled={busy} onClick={() => act("sent")} className="press h-11 rounded-btn px-3 text-sm font-semibold text-body hover:bg-subtle">
            시안 보냄으로
          </button>
          <button type="button" disabled={busy} onClick={() => act("reopen")} className="press h-11 rounded-btn px-3 text-sm font-semibold text-body hover:bg-subtle">
            대표 확인으로 되돌리기
          </button>
        </div>
      )}
      {row.status === "talking" && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line-soft pt-3">
          <span className="text-sm text-muted">사장님이 맡기기 전 · 마지막 말 {when(row.updatedAt)}</span>
          <button type="button" disabled={busy} onClick={() => act("reopen")} className="press h-11 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink">
            대표 확인으로 넘기기
          </button>
          <button type="button" disabled={busy} onClick={() => act("close")} className="press h-11 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink">
            닫기
          </button>
        </div>
      )}
      {row.status === "sent" && (
        <div className="flex flex-wrap gap-2 border-t border-line-soft pt-3">
          <button type="button" disabled={busy} onClick={() => act("close")} className="press h-11 rounded-btn border border-line px-4 text-sm font-semibold hover:border-ink">
            닫기
          </button>
        </div>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </li>
  );
}
