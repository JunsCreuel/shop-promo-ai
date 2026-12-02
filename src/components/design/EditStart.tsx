"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { elapsedLabel } from "@/components/auto-banner/makeSteps";

/** 지금 시각 (누른 뒤 흐르는 시간 표시용) */
const clock = () => Date.now();

/**
 * 수정 모드 입구 (P-025 2026-11-29 대표 "글 고치기 말고 수정 모드로 통합해" — 예전 "무엇을 고칠까요?" 다섯 갈래를 없앰).
 * 이미 연 시안은 페이지가 곧장 편집기로 보내고, 여기는 처음 여는 시안만: 시안 고르기 + "수정하기"(처음이면 · 수정 1번 사용, 누르기 전에 비용).
 * 편집기 안 도구 = 글자 수정 · 추가 · 사진 추가 · 크기 변경 · 위치 옮기기·지우기.
 */
export function EditStart({
  id,
  title,
  images,
  edits,
  paid,
  slot: first,
  tool = null,
  unlimited,
  trial,
}: {
  id: string;
  title: string;
  images: (string | null)[];
  edits: (string | null)[];
  paid: number[];
  slot: number;
  /** 편집기에서 펼친 채로 열 도구 (예전 ?fix= → text) */
  tool?: "text" | "photo" | "size" | "move" | null;
  unlimited: boolean;
  trial: boolean;
}) {
  const router = useRouter();
  const [slot, setSlot] = useState(first);
  const [busy, setBusy] = useState<number | null>(null);
  const [now, setNow] = useState(clock);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (busy === null) return;
    const t = window.setInterval(() => setNow(clock()), 1000);
    return () => window.clearInterval(t);
  }, [busy]);

  const opened = Boolean(edits[slot]) || paid.includes(slot);
  const locked = trial && !opened;

  async function open() {
    // 이미 연 칸도 서버에 묻는다 — 다른 비율로 다시 그린 사본이면 서버가 그 칸 처음 그림으로 새로 나눈다 (무료)
    const at = clock();
    setBusy(at);
    setNow(at);
    setMsg(null);
    try {
      const res = await fetch(`/api/designs/${id}/edit`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slot }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; id?: string; message?: string } | null;
      if (!res.ok || !data?.ok || !data.id) return setMsg(data?.message ?? "수정 화면을 준비하지 못했어요.");
      router.push(`/banner?d=${data.id}${tool ? `&tool=${tool}` : ""}`);
    } catch {
      setMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setBusy(null);
    }
  }

  const shown = images.flatMap((src, i) => (src ? [{ src, i }] : []));
  const picture = images[slot];

  return (
    <div className="lg:h-full lg:overflow-y-auto">
      <div className="mx-auto max-w-[640px] px-4 pb-12 pt-3 md:pt-6">
        <Link href={`/designs/${id}`} className="press -ml-2 inline-flex h-10 max-w-full items-center gap-1 rounded-btn px-2 text-sm text-body hover:bg-subtle">
          <span aria-hidden>←</span>
          <span className="truncate">{title || "디자인"}</span>
        </Link>
        <h1 className="mt-1 text-xl font-bold text-ink">디자인 수정</h1>
        {/* 시안이 여럿이면 고칠 시안 고르기 (작게) */}
        {shown.length > 1 && (
          <ul className="mt-4 flex gap-2" aria-label="고칠 시안">
            {shown.map(({ src, i }, n) => (
              <li key={i}>
                <button type="button" onClick={() => setSlot(i)} disabled={busy !== null} aria-pressed={slot === i} aria-label={`시안 ${n + 1}`} className={`block w-14 overflow-hidden rounded-print bg-white ${slot === i ? "ring-2 ring-brand-500 ring-offset-2" : "hover:ring-1 hover:ring-line"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 내 디자인 그림 */}
                  <img src={src} alt="" className="block w-full" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {picture && (
          <div className="mt-4 rounded-panel bg-subtle p-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- 내 디자인 그림 */}
            <img src={picture} alt="" className="mx-auto block max-h-[52dvh] w-auto rounded-print bg-white shadow-object" />
          </div>
        )}
        <button
          type="button"
          onClick={() => void open()}
          disabled={busy !== null || locked || !picture}
          className="press mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-btn bg-brand-700 px-6 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900 disabled:bg-line disabled:text-muted"
        >
          {busy !== null ? (
            <>
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />
              {`수정 화면 준비 중 · ${elapsedLabel(now - busy)}`}
            </>
          ) : locked ? (
            "수정하기 · 유료 전용"
          ) : opened || unlimited ? (
            "수정하기"
          ) : (
            "수정하기 · 수정 1번 사용"
          )}
        </button>
        {msg && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}
