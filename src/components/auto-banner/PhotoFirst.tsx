"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FullJob } from "./FullResults";

/**
 * 사진 먼저 (2026-11-25 사용자 "음식 먼저 렌더해서 배경에 넣고 문구를 묻는 단계" → 시험 6칸 중 5칸 첫 시도 통과 → "650크레딧 안에 넣고 만들어 줘").
 * ① 글자 없는 사진 2장 중 하나 고르기 (사진 없이도 됨) → ② 들어갈 글 확인·고치기 → 고른 사진이 "사장님 사진"처럼 완성 포스터의 주인공이 된다.
 * 사진은 새 홍보물 쿠폰의 사진 한 벌로 (크레딧을 따로 빼지 않음). 쿠폰이 없으면(예전 쿠폰 등) 사진 없이 글 확인으로 바로.
 */
const INPUT = "h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-2 focus:border-ink";
const AREA = "w-full resize-none rounded-btn border border-line bg-white px-4 py-3 text-base leading-relaxed outline-none focus:border-2 focus:border-ink";
const ASPECT_CLASS: Record<FullJob["aspect"], string> = { "1:1": "aspect-square", "4:5": "aspect-[4/5]", "3:4": "aspect-[3/4]", "16:9": "aspect-video", "9:16": "aspect-[9/16]" };

type PhotoState = { status: "loading" } | { status: "done"; photos: (string | null)[] } | { status: "skip" } | { status: "error"; message: string };

export function PhotoFirst({ job, onDone }: { job: FullJob; onDone: (job: FullJob) => void }) {
  const [state, setState] = useState<PhotoState>({ status: "loading" });
  const [picked, setPicked] = useState<number | null>(null);
  const [step, setStep] = useState<"photo" | "copy">("photo");
  const [draft, setDraft] = useState(job.draft);
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void (async () => {
      try {
        const res = await fetch("/api/auto/photos", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ticket: job.ticket ?? undefined, industryId: job.industry, subject: job.subject, aspect: job.aspect }),
        });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; photos?: (string | null)[]; message?: string } | null;
        if (res.status === 409) {
          // 사진 한 벌을 줄 수 없는 쿠폰 → 사진 없이 글 확인으로
          setState({ status: "skip" });
          setStep("copy");
          return;
        }
        if (!res.ok || !data?.ok || !data.photos?.some(Boolean)) return setState({ status: "error", message: data?.message ?? "사진을 만들지 못했어요." });
        setState({ status: "done", photos: data.photos });
        setPicked(data.photos.findIndex(Boolean));
      } catch {
        setState({ status: "error", message: "연결이 끊겼어요." });
      }
    })();
  }, [job]);

  const photos = state.status === "done" ? state.photos : [];
  const chosen = picked !== null ? (photos[picked] ?? null) : null;
  const set = (k: keyof typeof draft, v: string) => setDraft((d) => ({ ...d, [k]: v }));

  function finish(withPhoto: boolean) {
    const lines = new Set(draft.points.split("\n").map((l) => l.trim()));
    onDone({
      ...job,
      draft: { ...draft, headline: draft.headline.trim(), points: draft.points.split("\n").map((l) => l.trim()).filter(Boolean).join("\n") },
      // 사장님이 적은 줄 중 지운 줄은 "한 번만" 검사에서도 뺀다
      once: (job.once ?? []).filter((l) => lines.has(l)),
      photo: withPhoto && chosen ? chosen : job.photo,
      photoScene: Boolean(withPhoto && chosen),
    });
  }

  if (step === "photo") {
    return (
      <section className="space-y-4" aria-live="polite">
        <h2 className="text-lg font-bold text-ink">어떤 사진으로 만들까요?</h2>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4">
          {[0, 1].map((i) => (
            <li key={i}>
              {state.status === "loading" ? (
                <span className={`block w-full ${ASPECT_CLASS[job.aspect]} animate-pulse rounded-btn bg-subtle`} />
              ) : photos[i] ? (
                <button type="button" onClick={() => setPicked(i)} aria-pressed={picked === i} className={`block w-full overflow-hidden rounded-btn bg-white p-1 shadow-object ${picked === i ? "ring-2 ring-ink ring-offset-2" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 서버가 준 사진 (data URL) */}
                  <img src={photos[i] as string} alt={`사진 ${i + 1}`} className={`block w-full ${ASPECT_CLASS[job.aspect]} object-cover`} />
                </button>
              ) : (
                <span className={`flex w-full ${ASPECT_CLASS[job.aspect]} items-center justify-center rounded-btn bg-subtle text-sm text-muted`}>{state.status === "error" ? "" : "만들지 못했어요"}</span>
              )}
            </li>
          ))}
        </ul>
        {state.status === "error" && (
          <p className="text-sm text-danger" role="alert">
            {state.message}
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <button type="button" disabled={!chosen} onClick={() => setStep("copy")} className="press h-12 flex-1 rounded-btn bg-brand-700 text-base font-semibold text-white hover:bg-brand-800 disabled:opacity-50">
            이 사진으로
          </button>
          <button type="button" disabled={state.status === "loading"} onClick={() => (setPicked(null), setStep("copy"))} className="press h-12 flex-1 rounded-btn border border-line bg-white text-base font-medium text-ink hover:bg-subtle disabled:opacity-50">
            사진 없이 만들기
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-bold text-ink">이 글로 만들까요?</h2>
      {chosen && (
        // eslint-disable-next-line @next/next/no-img-element -- 고른 사진 (data URL)
        <img src={chosen} alt="고른 사진" className={`w-28 rounded-btn object-cover shadow-object ${ASPECT_CLASS[job.aspect]}`} />
      )}
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
        <Field label="머리글">
          <input className={INPUT} value={draft.label} maxLength={16} onChange={(e) => set("label", e.target.value)} aria-label="머리글" />
        </Field>
        <Field label="가게 이름">
          <input className={INPUT} value={draft.shop} maxLength={20} onChange={(e) => set("shop", e.target.value)} aria-label="가게 이름" />
        </Field>
        <Field label="큰 제목 (두 줄까지)">
          <textarea className={AREA} rows={2} value={draft.headline} maxLength={40} onChange={(e) => set("headline", e.target.value.split("\n").slice(0, 2).join("\n"))} aria-label="큰 제목" />
        </Field>
        <Field label="특징 (줄마다 하나)">
          <textarea className={AREA} rows={4} value={draft.points} maxLength={160} onChange={(e) => set("points", e.target.value.split("\n").slice(0, 4).join("\n"))} aria-label="특징" />
        </Field>
        <Field label="가격">
          <input className={INPUT} value={draft.price} maxLength={14} onChange={(e) => set("price", e.target.value)} aria-label="가격" />
        </Field>
      </div>
      <button type="button" disabled={!draft.headline.trim()} onClick={() => finish(true)} className="press h-12 w-full rounded-btn bg-brand-700 text-base font-semibold text-white hover:bg-brand-800 disabled:opacity-50">
        이 글로 만들기
      </button>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted">{label}</span>
      {children}
    </label>
  );
}
