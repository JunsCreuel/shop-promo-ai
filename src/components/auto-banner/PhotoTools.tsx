"use client";

import { useState } from "react";
import { CREDIT_COST } from "@/lib/credits/plans";
import { callPhoto, photoData, type PhotoToolId } from "./aiClient";
import { saveFiles } from "../ui/saveFiles";
import { blobFrom } from "@/lib/blobFrom";

/**
 * 사진 편집기 (2026-11-20 P-030 사용자 "폰카메라로 찍어서 마음에 안 들면 편집할 수 있는 사진 편집기"):
 * 올린 사진 하나를 골라 배경 지우기 · 선명하게 · 스튜디오 사진으로. 바꾼 사진이 그 자리를 대신해 포스터에 그대로 쓰이고, 다운로드도 된다.
 */
const TOOLS: { id: PhotoToolId; name: string; credits: number }[] = [
  { id: "cut", name: "배경 지우기", credits: CREDIT_COST.photoCut },
  { id: "sharp", name: "선명하게", credits: CREDIT_COST.photoSharp },
  { id: "studio", name: "스튜디오 사진으로", credits: CREDIT_COST.photoStudio },
];

export function PhotoTools({ photos, onReplace, noRedraw }: { photos: string[]; onReplace: (i: number, src: string) => void; noRedraw?: boolean }) {
  const [pick, setPick] = useState(0);
  const [busy, setBusy] = useState<PhotoToolId | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [edited, setEdited] = useState<Record<number, string>>({});
  if (!photos.length) return null;
  const i = Math.min(pick, photos.length - 1);

  async function run(tool: PhotoToolId) {
    if (busy) return;
    setBusy(tool);
    setMsg(null);
    try {
      const src = await photoData(photos[i], 2048, 0.9);
      const r = await callPhoto(src, tool);
      if (!r.ok) return setMsg(r.message);
      const blob = await blobFrom(r.image);
      const url = URL.createObjectURL(blob);
      setEdited((e) => ({ ...e, [i]: r.image }));
      onReplace(i, url);
    } catch {
      setMsg("사진을 바꾸지 못했어요.");
    } finally {
      setBusy(null);
    }
  }

  async function download() {
    const data = edited[i];
    if (!data) return;
    const blob = await blobFrom(data);
    const ext = blob.type === "image/png" ? "png" : "jpg";
    await saveFiles([{ blob, name: `promo-photo-${i + 1}.${ext}` }]);
  }

  return (
    <div className="mt-3 rounded-card border border-line-soft bg-white p-3">
      <p className="text-sm font-semibold text-ink">사진 다듬기</p>
      {photos.length > 1 && (
        <div className="mt-2 flex gap-2" role="group" aria-label="다듬을 사진">
          {photos.map((src, k) => (
            <button key={k} type="button" onClick={() => setPick(k)} aria-pressed={k === i} className={`overflow-hidden rounded-btn ${k === i ? "ring-2 ring-ink" : "ring-1 ring-line"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저 안 사진 미리보기 */}
              <img src={src} alt={`사진 ${k + 1}`} className="h-10 w-10 object-cover" />
            </button>
          ))}
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {TOOLS.filter((t) => !(noRedraw && t.id === "studio")).map((t) => (
          <button key={t.id} type="button" onClick={() => run(t.id)} disabled={Boolean(busy)} className="press inline-flex h-10 items-center gap-1.5 rounded-btn border border-line bg-white px-3 text-sm font-medium text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-40">
            {busy === t.id && <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-ink" aria-hidden />}
            {t.name} <span className="tabular-nums text-muted">{t.credits}</span>
          </button>
        ))}
        {edited[i] && (
          <button type="button" onClick={download} className="press h-10 rounded-btn px-2 text-sm font-medium text-body hover:text-ink">
            다운로드
          </button>
        )}
      </div>
      {msg && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {msg}
        </p>
      )}
    </div>
  );
}
