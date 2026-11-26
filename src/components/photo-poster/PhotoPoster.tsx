"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { LiveCanvas } from "@/components/auto-banner/LiveCanvas";
import { callCutout, photoData } from "@/components/auto-banner/aiClient";
import { setDraft } from "@/components/banner-editor/draft";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "@/components/banner-editor/fonts";
import { exportPixels, screenPixels } from "@/components/banner-editor/templates";
import { addWatermark } from "@/components/banner-editor/watermark";
import { watermarkOn, type CreditStatus } from "@/lib/credits/plans";
import { POSTER_MENU_MAX, POSTER_TONES, composePhotoPoster, type PosterMenu, type PosterToneId } from "./composePhotoPoster";
import { trimCutout } from "./trimCutout";
import type { ShopProfile } from "@/lib/profile/types";

/**
 * 사진 포스터 화면 (2026-11-21): 메뉴 사진을 올리면 배경만 지워 그대로 놓고, 적은 글·가격을 메뉴 수에 맞는 구도로 그린다.
 * 그림을 새로 그리지 않으므로 적는 대로 바로 바뀐다. 다운로드 규칙은 편집기와 같다 (무료 체험 = 워터마크 + 화면 크기).
 * 사진은 배경을 지우는 데만 쓰고 저장하지 않는다 ("편집기에서 열기"로 넘기면 편집기가 내 디자인에 저장).
 */

type Row = PosterMenu & { key: number; busy: boolean; error: string };
const row = (key: number): Row => ({ key, name: "", price: "", desc: "", photo: null, busy: false, error: "" });

const CUT_FAIL = "배경을 지우지 못했어요. 다른 사진으로 해 주세요.";

export default function PhotoPoster({ initialCredits, initialShop }: { initialCredits: CreditStatus | null; initialShop?: ShopProfile }) {
  const router = useRouter();
  const [shop, setShop] = useState(initialShop?.name ?? "");
  const [headline, setHeadline] = useState("");
  const [sub, setSub] = useState("");
  const [tone, setTone] = useState<PosterToneId>("butter");
  const [rows, setRows] = useState<Row[]>([row(0)]);
  const nextKey = useRef(1);
  const [fontFamily] = useState(() => canvasSansFamily());
  const [fontsTick, setFontsTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const exportRef = useRef<((opts?: { width?: number; mime?: "image/png" | "image/jpeg" }) => Promise<Blob | null>) | null>(null);
  const { save, retry } = useSaveFiles();

  const mark = Boolean(initialCredits && !initialCredits.unlimited && watermarkOn(initialCredits.plan));
  const item = useMemo(() => composePhotoPoster({ shop, headline, sub, tone, menus: rows }), [shop, headline, sub, tone, rows]);
  const ready = Boolean(headline.trim()) && rows.every((r) => r.photo && !r.busy);

  // 캔버스 글꼴을 미리 받아 둔 뒤 다시 그린다 (글이 바뀔 때만)
  const fontKey = item.layers.map((l) => (l.kind === "text" ? `${l.fontWeight}${l.text}` : "")).join("");
  useEffect(() => {
    let alive = true;
    const jobs: Promise<unknown>[] = [loadCanvasSans(fontFamily)];
    for (const l of item.layers) if (l.kind === "text" && l.font && l.font !== "sans") jobs.push(loadFontFor(l.font, l.fontWeight, l.text));
    void Promise.all(jobs).then(() => alive && setFontsTick((t) => t + 1));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontKey, fontFamily]);

  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  async function addPhoto(key: number, file: File | undefined) {
    if (!file) return;
    patch(key, { busy: true, error: "" });
    const url = URL.createObjectURL(file);
    try {
      const cut = await callCutout(await photoData(url, 1600, 0.88));
      if (!cut) throw new Error("cut");
      patch(key, { photo: await trimCutout(cut), busy: false });
    } catch {
      patch(key, { busy: false, error: CUT_FAIL });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function download() {
    if (!exportRef.current || saving) return;
    const out = mark ? screenPixels(item.size) : exportPixels(item.size);
    setSaving(true);
    try {
      let blob = await exportRef.current({ width: out.w, mime: "image/jpeg" });
      if (!blob) return;
      if (mark) blob = await addWatermark(blob, "image/jpeg");
      await save([{ blob, name: `poster-${out.w}x${out.h}${mark ? "-preview" : ""}.jpg` }]);
    } finally {
      setSaving(false);
    }
  }

  function openEditor() {
    setDraft({ size: item.size, background: item.background, layers: item.layers, title: `${shop.trim() || "우리 가게"} · 사진 포스터` });
    router.push("/banner");
  }

  return (
    <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-8">
      <h1 className="font-display text-xl font-bold xl:text-2xl">사진 포스터</h1>
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <div className="space-y-8">
          <section className="space-y-3">
            <Field label="가게 이름" htmlFor="pp-shop">
              <Input id="pp-shop" value={shop} maxLength={24} onChange={(e) => setShop(e.target.value)} />
            </Field>
            <Field label="큰 제목" htmlFor="pp-head">
              <Textarea id="pp-head" rows={2} value={headline} maxLength={40} onChange={(e) => setHeadline(e.target.value)} placeholder={"예) 선선한 바람,\n따끈한 국물 한 입"} />
            </Field>
            <Field label="한 줄 설명" htmlFor="pp-sub">
              <Input id="pp-sub" value={sub} maxLength={40} onChange={(e) => setSub(e.target.value)} />
            </Field>
          </section>

          {rows.map((r, i) => (
            <section key={r.key} className="space-y-3 border-t border-line pt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-ink">메뉴 {i + 1}</h2>
                {rows.length > 1 && (
                  <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="press h-9 rounded-btn px-3 text-sm text-body hover:bg-subtle hover:text-ink">
                    빼기
                  </button>
                )}
              </div>
              <div className="flex items-start gap-4">
                <label
                  className={`press relative flex h-28 w-28 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-card border border-dashed border-line bg-subtle text-sm text-muted hover:border-ink ${r.busy ? "animate-pulse" : ""}`}
                >
                  {r.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- 브라우저가 만든 누끼 (data URL)
                    <img src={r.photo.src} alt="" className="h-full w-full object-contain p-2" />
                  ) : (
                    <span>{r.busy ? "배경 지우는 중…" : "사진"}</span>
                  )}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={r.busy} aria-label={`메뉴 ${i + 1} 사진`} onChange={(e) => void addPhoto(r.key, e.target.files?.[0])} />
                </label>
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_92px] gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
                    <Input value={r.name} maxLength={20} aria-label={`메뉴 ${i + 1} 이름`} placeholder="이름" onChange={(e) => patch(r.key, { name: e.target.value })} />
                    <Input value={r.price} maxLength={12} inputMode="numeric" aria-label={`메뉴 ${i + 1} 가격`} placeholder="가격" onChange={(e) => patch(r.key, { price: e.target.value })} />
                  </div>
                  {rows.length > 1 && <Input value={r.desc} maxLength={40} aria-label={`메뉴 ${i + 1} 설명`} placeholder="설명" onChange={(e) => patch(r.key, { desc: e.target.value })} />}
                </div>
              </div>
              {r.error && (
                <p className="text-sm text-danger" role="alert">
                  {r.error}
                </p>
              )}
            </section>
          ))}

          {rows.length < POSTER_MENU_MAX && (
            <button type="button" onClick={() => setRows((rs) => [...rs, row(nextKey.current++)])} className="press h-11 w-full rounded-btn border border-line text-sm font-semibold text-ink hover:border-ink">
              메뉴 추가
            </button>
          )}

          <section className="border-t border-line pt-6">
            <h2 className="text-base font-bold text-ink">바탕색</h2>
            <div className="mt-3 flex flex-wrap gap-3" role="radiogroup" aria-label="바탕색">
              {POSTER_TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={tone === t.id}
                  aria-label={t.name}
                  onClick={() => setTone(t.id)}
                  className={`press h-11 w-11 rounded-full border ${tone === t.id ? "border-ink ring-2 ring-ink ring-offset-2" : "border-line"}`}
                  style={{ backgroundColor: t.bg }}
                />
              ))}
            </div>
          </section>
        </div>

        <div className="lg:sticky lg:top-8 lg:self-start">
          <div className="pointer-events-none overflow-hidden rounded-card shadow-object">
            <LiveCanvas key={fontsTick} item={item} fontFamily={fontFamily} maxH={640} onChange={() => {}} exportRef={exportRef} watermark={mark} />
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            {retry}
            <button type="button" disabled={!ready} onClick={openEditor} className="press h-11 rounded-btn border border-line px-5 text-sm font-semibold text-ink hover:border-ink disabled:opacity-40">
              편집기에서 열기
            </button>
            <button type="button" disabled={!ready || saving} onClick={() => void download()} className="press h-11 rounded-btn bg-brand-700 px-6 text-sm font-semibold text-white hover:bg-brand-800 active:bg-brand-900 disabled:opacity-40">
              다운로드
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block text-base font-bold text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}
