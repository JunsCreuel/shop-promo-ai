"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { elapsedLabel } from "@/components/auto-banner/makeSteps";

/** 지금 시각 (누른 뒤 흐르는 시간 표시용) */
const clock = () => Date.now();

/** 수정 화면에서 펼쳐 둘 도구 (BannerEditor ?tool=) */
type Tool = "text" | "photo" | "size";
const ROWS: { id: string; label: string; tool?: Tool }[] = [
  { id: "fix", label: "글 고치기" },
  { id: "text", label: "글자 넣기", tool: "text" },
  { id: "photo", label: "사진 더 넣기", tool: "photo" },
  { id: "size", label: "크기 바꾸기", tool: "size" },
  { id: "move", label: "위치 옮기기·지우기" },
];

/**
 * 무엇을 고칠까요? W4 (P-016 구조 4, 디자인·UX팀 p016-structure.md 2-1 · 이름 표 1안).
 * 새 홍보물(full): 글 고치기 = 그 시안을 고친 글로 다시 그리기(디자인 화면 글 고치기 칸), 나머지 = 그 칸을 나눈 수정 화면.
 *   처음 나누는 칸이면 줄마다 "수정 1번 사용" (기준집 4장: 누르기 전에 비용), 한 번 나눈 칸은 꼬리 없음.
 * 그 밖(예전 엔진·편집기): 글자가 진짜 글자라 수정 화면에서 바로 — 비용 없음.
 */
export function EditMenu({
  id,
  title,
  thumb,
  full,
  unlimited,
  trial,
}: {
  id: string;
  title: string;
  thumb: string | null;
  full: { images: (string | null)[]; edits: (string | null)[]; paid: number[]; slot: number } | null;
  unlimited: boolean;
  trial: boolean;
}) {
  const router = useRouter();
  const [slot, setSlot] = useState(full?.slot ?? 0);
  const [busy, setBusy] = useState<{ row: string; at: number } | null>(null);
  const [now, setNow] = useState(clock);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!busy) return;
    const t = window.setInterval(() => setNow(clock()), 1000);
    return () => window.clearInterval(t);
  }, [busy]);

  const split = full ? Boolean(full.edits[slot]) || full.paid.includes(slot) : true;
  const tail = (what: string) => (unlimited ? "" : `${what} 사용`);

  async function open(row: string, tool?: Tool) {
    const q = tool ? `&tool=${tool}` : "";
    if (!full) return router.push(`/banner?d=${id}${q}`);
    const known = full.edits[slot];
    if (known) return router.push(`/banner?d=${known}${q}`);
    const at = clock();
    setBusy({ row, at });
    setNow(at);
    setMsg(null);
    try {
      const res = await fetch(`/api/designs/${id}/edit`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slot }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; id?: string; message?: string } | null;
      if (!res.ok || !data?.ok || !data.id) return setMsg(data?.message ?? "수정 화면을 준비하지 못했어요.");
      router.push(`/banner?d=${data.id}${q}`);
    } catch {
      setMsg("연결이 끊겼어요.");
    } finally {
      setBusy(null);
    }
  }

  const picture = full ? full.images[slot] : thumb;
  const shown = full ? full.images.flatMap((src, i) => (src ? [{ src, i }] : [])) : [];

  return (
    <div className="lg:h-full lg:overflow-y-auto">
      <div className="mx-auto max-w-[640px] px-4 pb-12 pt-3 md:pt-6">
        <Link href={`/designs/${id}`} className="press -ml-2 inline-flex h-10 max-w-full items-center gap-1 rounded-btn px-2 text-sm text-body hover:bg-subtle">
          <span aria-hidden>←</span>
          <span className="truncate">{title || "디자인"}</span>
        </Link>
        <div className="mt-3 flex items-center gap-4">
          {picture && (
            // eslint-disable-next-line @next/next/no-img-element -- 내 디자인 그림
            <img src={picture} alt="" className="w-24 shrink-0 rounded-print bg-subtle shadow-object" />
          )}
          <h1 className="text-xl font-bold text-ink">무엇을 고칠까요?</h1>
        </div>
        {/* 시안이 여럿이면 고칠 시안 고르기 */}
        {shown.length > 1 && (
          <ul className="mt-4 flex gap-2" aria-label="고칠 시안">
            {shown.map(({ src, i }) => (
              <li key={i}>
                <button type="button" onClick={() => setSlot(i)} disabled={Boolean(busy)} aria-pressed={slot === i} aria-label={`시안 ${i + 1}`} className={`block w-14 overflow-hidden rounded-print bg-white ${slot === i ? "ring-2 ring-ink ring-offset-2" : "hover:ring-1 hover:ring-line"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 내 디자인 그림 */}
                  <img src={src} alt="" className="block w-full" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <ul className="mt-5 divide-y divide-line-soft overflow-hidden rounded-card border border-line">
          {ROWS.map((r) => {
            // 글 고치기 (full): 그 시안을 고친 글로 다시 그림 = 이 시안 다시 만들기 1번. 무료 체험은 잠금
            if (r.id === "fix" && full) {
              return (
                <li key={r.id}>
                  {trial ? (
                    <span className="flex min-h-14 flex-col justify-center px-4 py-3 text-muted">
                      <span className="text-base font-semibold">{r.label}</span>
                      <span className="text-sm">유료 전용</span>
                    </span>
                  ) : (
                    <Link href={`/designs/${id}?fix=${slot}`} className="press flex min-h-14 flex-col justify-center px-4 py-3 hover:bg-subtle">
                      <span className="text-base font-semibold text-ink">{r.label}</span>
                      <span className="text-sm text-muted">{`이 시안 다시 만들기${unlimited ? "" : " · 1번 사용"}`}</span>
                    </Link>
                  )}
                </li>
              );
            }
            const locked = Boolean(full) && trial && !split;
            const cost = full && !split ? tail("수정 1번") : "";
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => void open(r.id, r.tool)}
                  disabled={Boolean(busy) || locked || (Boolean(full) && !full?.images[slot])}
                  className="press flex min-h-14 w-full flex-col justify-center px-4 py-3 text-left hover:bg-subtle disabled:text-muted disabled:hover:bg-transparent"
                >
                  <span className="text-base font-semibold">{r.label}</span>
                  {busy?.row === r.id ? (
                    <span className="text-sm text-muted">{`수정 화면 준비 중 · ${elapsedLabel(now - busy.at)}`}</span>
                  ) : locked ? (
                    <span className="text-sm text-muted">유료 전용</span>
                  ) : cost ? (
                    <span className="text-sm text-muted">{cost}</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
        {msg && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}
