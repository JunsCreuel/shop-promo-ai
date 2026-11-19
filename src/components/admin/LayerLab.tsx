"use client";

import { useEffect, useRef, useState } from "react";
import { topLayerAt, type Box, type HitLayer } from "./layerMath";

/**
 * 레이어로 나누기 시험 (관리자만, 2026-11-19 사용자 "누끼를 따서 오브제를 직접 옮길 수 있는 수정 공간" → 먼저 시험).
 * 홍보물 그림 한 장을 올리거나 우리 예시를 고르면 → 투명 레이어 N장 (fal Qwen Image Layered, 한 번 약 70원, 저장 안 함).
 * 레이어마다 켜고 끄기 · 그림 위에서 끌어 옮기기 · 합친 그림 다운로드. 볼 것: 물건·글자가 잘 갈라지는지, 옮긴 자리 뒤가 비지 않는지, 경계.
 */
const COUNTS = [3, 4, 5, 6, 8] as const;
const SAMPLES = [
  { label: "매거진 커버 (네일)", src: "/create/looks/studio.webp" },
  { label: "감성 사진 (베이커리)", src: "/create/looks/free.webp" },
  { label: "콜라주 (치킨)", src: "/create/looks/now.webp" },
  { label: "실사 콜라주 (필라테스)", src: "/create/looks/real.webp" },
];
const chip = (on: boolean) => `h-10 rounded-btn border px-3 text-sm ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`;

type Layer = { image: string; box: Box | null; cover: number };
type Live = Layer & HitLayer;

function readFile(f: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(f);
  });
}

async function urlToData(src: string): Promise<string> {
  const b = await fetch(src).then((r) => r.blob());
  return readFile(new File([b], "x", { type: b.type }));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error("load"));
    im.src = src;
  });
}

async function alphaOf(src: string, w: number, h: number): Promise<Uint8ClampedArray> {
  const im = await loadImage(src);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return new Uint8ClampedArray(w * h * 4);
  g.drawImage(im, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}

export function LayerLab() {
  const [image, setImage] = useState<string | null>(null);
  const [count, setCount] = useState<(typeof COUNTS)[number]>(4);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [layers, setLayers] = useState<Live[]>([]);
  const [pick, setPick] = useState(-1);
  const [took, setTook] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; x: number; y: number; dx: number; dy: number } | null>(null);

  async function run() {
    if (!image) return setMsg("그림을 먼저 골라 주세요.");
    setBusy(true);
    setMsg(null);
    setLayers([]);
    setPick(-1);
    try {
      const res = await fetch("/api/admin/lab", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "layers", image, layers: count, ...(caption.trim() ? { caption: caption.trim() } : {}) }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; w?: number; h?: number; layers?: Layer[]; ms?: number; message?: string } | null;
      if (!res.ok || !data?.ok || !data.layers?.length || !data.w || !data.h) return setMsg(data?.message ?? "나누지 못했어요.");
      const w = data.w, h = data.h;
      const live = await Promise.all(data.layers.map(async (l) => ({ ...l, alpha: await alphaOf(l.image, w, h), w, h, dx: 0, dy: 0, visible: true })));
      setSize({ w, h });
      setLayers(live);
      setTook(data.ms ?? 0);
    } catch {
      setMsg("연결이 끊겼어요.");
    } finally {
      setBusy(false);
    }
  }

  /** 화면 좌표 → 원래 그림 좌표 */
  function natural(e: React.PointerEvent): { x: number; y: number } | null {
    const el = stage.current;
    if (!el || !size) return null;
    const r = el.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * size.w, y: ((e.clientY - r.top) / r.height) * size.h };
  }

  function down(e: React.PointerEvent) {
    const p = natural(e);
    if (!p) return;
    const i = topLayerAt(layers, p.x, p.y);
    setPick(i);
    // 맨 아래(배경) 레이어는 끌지 않는다
    if (i <= 0) return;
    drag.current = { i, x: p.x, y: p.y, dx: layers[i].dx, dy: layers[i].dy };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  function move(e: React.PointerEvent) {
    const d = drag.current;
    const p = d && natural(e);
    if (!d || !p) return;
    setLayers((ls) => ls.map((l, i) => (i === d.i ? { ...l, dx: Math.round(d.dx + p.x - d.x), dy: Math.round(d.dy + p.y - d.y) } : l)));
  }

  async function download() {
    if (!size) return;
    const c = document.createElement("canvas");
    c.width = size.w;
    c.height = size.h;
    const g = c.getContext("2d");
    if (!g) return;
    for (const l of layers) if (l.visible) g.drawImage(await loadImage(l.image), l.dx, l.dy, l.w, l.h);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = "layers-merged.png";
    a.click();
  }

  useEffect(() => {
    const up = () => (drag.current = null);
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, []);

  const sel = pick >= 0 ? layers[pick] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-muted">예시</span>
        {SAMPLES.map((s) => (
          <button key={s.src} type="button" className={chip(false)} onClick={() => void urlToData(s.src).then(setImage).catch(() => setMsg("그림을 읽지 못했어요."))}>
            {s.label}
          </button>
        ))}
        <label className="text-sm text-muted">
          또는 직접 올리기
          <input type="file" accept="image/jpeg,image/png,image/webp" className="block text-sm text-ink" onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f).then(setImage).catch(() => setMsg("그림을 읽지 못했어요.")); }} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-muted">레이어 수</span>
        {COUNTS.map((n) => (
          <button key={n} type="button" onClick={() => setCount(n)} aria-pressed={count === n} className={chip(count === n)}>
            {n}
          </button>
        ))}
        <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} placeholder="그림 설명 (선택, 영어)" className="h-10 min-w-0 flex-1 rounded-btn border border-line px-3 text-sm" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- 고른 그림 미리보기 (data URL, 저장하지 않음) */}
        {image && <img src={image} alt="나눌 그림" className="h-24 w-auto rounded-btn border border-line-soft" />}
        <button type="button" onClick={() => void run()} disabled={busy || !image} className="h-11 rounded-btn bg-brand-700 px-5 text-sm font-semibold text-white disabled:bg-brand-300">
          {busy ? "나누는 중…" : "레이어로 나누기 (약 70원)"}
        </button>
        {msg && <span className="text-sm text-danger">{msg}</span>}
      </div>

      {size && layers.length > 0 && (
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="w-full max-w-[520px] shrink-0">
            <div
              ref={stage}
              onPointerDown={down}
              onPointerMove={move}
              className="relative w-full touch-none select-none overflow-hidden rounded-btn border border-line bg-subtle"
              style={{ aspectRatio: `${size.w} / ${size.h}` }}
            >
              {layers.map((l, i) =>
                l.visible ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 레이어 그림 (data URL)
                  <img key={i} src={l.image} alt="" draggable={false} className="pointer-events-none absolute left-0 top-0 h-full w-full" style={{ transform: `translate(${(l.dx / size.w) * 100}%, ${(l.dy / size.h) * 100}%)` }} />
                ) : null,
              )}
              {sel?.box && (
                <span
                  className="pointer-events-none absolute border-2 border-brand-500"
                  style={{ left: `${((sel.box.x + sel.dx) / size.w) * 100}%`, top: `${((sel.box.y + sel.dy) / size.h) * 100}%`, width: `${(sel.box.w / size.w) * 100}%`, height: `${(sel.box.h / size.h) * 100}%` }}
                />
              )}
            </div>
            <p className="mt-2 text-sm text-muted tabular-nums">{`${size.w}×${size.h} · 레이어 ${layers.length}장 · ${(took / 1000).toFixed(1)}초 · 그림을 눌러 고르고 끌어 옮기기 (맨 아래 레이어는 고정)`}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={chip(false)} onClick={() => setLayers((ls) => ls.map((l) => ({ ...l, dx: 0, dy: 0, visible: true })))}>
                원래대로
              </button>
              <button type="button" className={chip(false)} onClick={() => void download()}>
                합친 그림 다운로드
              </button>
            </div>
          </div>
          <ol className="grid min-w-0 flex-1 grid-cols-2 gap-3 sm:grid-cols-3">
            {layers
              .map((l, i) => ({ l, i }))
              .reverse()
              .map(({ l, i }) => (
                <li key={i} className={`rounded-btn border p-2 ${pick === i ? "border-ink" : "border-line"}`}>
                  <button type="button" onClick={() => setPick(i)} className="block w-full">
                    <span className="block overflow-hidden rounded-btn bg-subtle" style={{ aspectRatio: `${size.w} / ${size.h}` }}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- 레이어 그림 (data URL) */}
                      <img src={l.image} alt={`레이어 ${i + 1}`} className="h-full w-full object-contain" />
                    </span>
                  </button>
                  <label className="mt-2 flex items-center justify-between gap-2 text-sm">
                    <span className="tabular-nums">{`${i + 1}${i === 0 ? " · 맨 아래" : ""} · ${Math.round(l.cover * 100)}%`}</span>
                    <input type="checkbox" checked={l.visible} onChange={(e) => setLayers((ls) => ls.map((x, j) => (j === i ? { ...x, visible: e.target.checked } : x)))} aria-label={`레이어 ${i + 1} 보이기`} />
                  </label>
                </li>
              ))}
          </ol>
        </div>
      )}
    </div>
  );
}
