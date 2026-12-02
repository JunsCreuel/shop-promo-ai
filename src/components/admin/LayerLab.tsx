"use client";

import { useEffect, useRef, useState } from "react";
import { topLayerAt, type Box } from "./layerMath";

/**
 * 레이어로 나누기 시험 (관리자만, 2026-11-19 사용자 "누끼를 따서 오브제를 직접 옮길 수 있는 수정 공간, 화질이 깨지면 안 된다").
 * 방식 둘 (저장 안 함, 하루 시험 횟수에 같이 셈):
 *   원본 크기 = 물건·글자를 원본 픽셀 그대로 하나씩 오리고(SAM 3) 그 자리를 지운 배경(Bria Eraser) — 약 100원 (lib/auto/fullResSplit.ts)
 *   빠르게 = Qwen Image Layered 로 레이어 N장 — 약 70원, 결과가 약 0.4MP 로 줄어듦 (lib/auto/layerSplit.ts)
 * 맨 아래(배경)는 고정, 나머지는 그림 위에서 끌어 옮기기 · 켜고 끄기 · 합친 그림 원래 크기로 다운로드.
 */
const COUNTS = [3, 4, 5, 6, 8] as const;
const METHODS = [
  { id: "fullres", label: "원본 크기 (약 100원)" },
  { id: "layers", label: "빠르게 · 작아짐 (약 70원)" },
] as const;
type Method = (typeof METHODS)[number]["id"];
const SAMPLES = [
  { label: "매거진 커버 (네일)", src: "/create/looks/studio.webp" },
  { label: "감성 사진 (베이커리)", src: "/create/looks/free.webp" },
  { label: "콜라주 (치킨)", src: "/create/looks/now.webp" },
  { label: "실사 콜라주 (필라테스)", src: "/create/looks/real.webp" },
];
const PLATES = [
  { id: "both", label: "둘 다 비교 (약 330원)" },
  { id: "eraser", label: "지우개 모델만" },
  { id: "ai", label: "AI 다시 그리기만" },
] as const;
type PlateMode = (typeof PLATES)[number]["id"];
const chip = (on: boolean) => `h-10 rounded-btn border px-3 text-sm ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`;

/** 레이어 한 장: 원래 그림 좌표에서 (x0, y0) 에 놓인 w×h 그림, 옮긴 거리 dx·dy */
type Live = { image: string; label: string; x0: number; y0: number; w: number; h: number; dx: number; dy: number; visible: boolean; alpha: Uint8ClampedArray; box: Box | null; cover: number };
type Result = { w: number; h: number; layers: Live[]; ms: number; note: string; plates?: { eraser: string; ai: string } };

function readFile(f: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(f);
  });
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

type Api = {
  ok?: boolean;
  message?: string;
  w?: number;
  h?: number;
  ms?: number;
  layers?: { image: string; label?: string; kind?: string; x?: number; y?: number; w?: number; h?: number; box?: Box | null; cover: number }[];
  plate?: string;
  plateNative?: { w: number; h: number };
  misses?: string[];
  plateAi?: string;
  plateAiNative?: { w: number; h: number };
  aiMs?: number;
};

async function toResult(method: Method, d: Api, source: { w: number; h: number }): Promise<Result | null> {
  if (!d.w || !d.h || !d.layers) return null;
  const W = d.w, H = d.h;
  const sec = `${((d.ms ?? 0) / 1000).toFixed(1)}초`;
  if (method === "layers") {
    const layers = await Promise.all(d.layers.map(async (l, i) => ({ image: l.image, label: i === 0 ? "맨 아래" : `레이어 ${i + 1}`, x0: 0, y0: 0, w: W, h: H, dx: 0, dy: 0, visible: true, alpha: await alphaOf(l.image, W, H), box: l.box ?? null, cover: l.cover })));
    return { w: W, h: H, layers, ms: d.ms ?? 0, note: `원본 ${source.w}×${source.h} → 결과 ${W}×${H} · 레이어 ${layers.length}장 · ${sec}` };
  }
  if (!d.plate) return null;
  const plate: Live = { image: d.plate, label: "배경 (지운 자리 메움)", x0: 0, y0: 0, w: W, h: H, dx: 0, dy: 0, visible: true, alpha: new Uint8ClampedArray(0), box: null, cover: 1 };
  const parts = await Promise.all(
    d.layers.map(async (l) => {
      const w = l.w ?? 0, h = l.h ?? 0;
      return { image: l.image, label: `${l.label ?? ""}${l.kind === "text" ? " · 글자" : ""}`, x0: l.x ?? 0, y0: l.y ?? 0, w, h, dx: 0, dy: 0, visible: true, alpha: await alphaOf(l.image, w, h), box: { x: 0, y: 0, w, h }, cover: l.cover };
    }),
  );
  const pn = d.plateNative;
  const plateNote = pn ? `배경 ${pn.w}×${pn.h}${pn.w === W && pn.h === H ? " (그대로)" : " (크기 다름 → 맞춤)"}` : "";
  const miss = d.misses?.length ? ` · 못 오림: ${d.misses.join(", ")}` : "";
  const ai = d.plateAi && d.plateAiNative ? ` · AI 배경 ${d.plateAiNative.w}×${d.plateAiNative.h} → 원본 크기로 맞춤 (${((d.aiMs ?? 0) / 1000).toFixed(1)}초)` : "";
  return { w: W, h: H, layers: [plate, ...parts], ms: d.ms ?? 0, note: `원본 ${W}×${H} · ${plateNote}${ai} · 레이어 ${parts.length}장${miss} · ${sec}`, ...(d.plateAi ? { plates: { eraser: d.plate, ai: d.plateAi } } : {}) };
}

export function LayerLab() {
  const [image, setImage] = useState<string | null>(null);
  const [source, setSource] = useState<{ w: number; h: number } | null>(null);
  const [method, setMethod] = useState<Method>("fullres");
  const [count, setCount] = useState<(typeof COUNTS)[number]>(4);
  const [plateMode, setPlateMode] = useState<PlateMode>("both");
  const [platePick, setPlatePick] = useState<"eraser" | "ai">("ai");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [pick, setPick] = useState(-1);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; x: number; y: number; dx: number; dy: number } | null>(null);

  async function choose(data: string) {
    setImage(data);
    const im = await loadImage(data);
    setSource({ w: im.naturalWidth, h: im.naturalHeight });
  }

  async function run() {
    if (!image || !source) return setMsg("그림을 먼저 골라 주세요.");
    setBusy(true);
    setMsg(null);
    setRes(null);
    setPick(-1);
    try {
      const body = method === "fullres" ? { mode: "fullres", image, plate: plateMode, ...(hint.trim() ? { hint: hint.trim() } : {}) } : { mode: "layers", image, layers: count, ...(hint.trim() ? { caption: hint.trim() } : {}) };
      const r = await fetch("/api/admin/lab", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = (await r.json().catch(() => null)) as Api | null;
      if (!r.ok || !d?.ok) return setMsg(d?.message ?? "나누지 못했어요.");
      const out = await toResult(method, d, source);
      if (!out) return setMsg("결과를 읽지 못했어요.");
      setRes(out);
    } catch {
      setMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setBusy(false);
    }
  }

  const hits = () => (res?.layers ?? []).map((l) => ({ alpha: l.alpha, w: l.w, h: l.h, dx: l.x0 + l.dx, dy: l.y0 + l.dy, visible: l.visible && l.alpha.length > 0 }));

  function natural(e: React.PointerEvent): { x: number; y: number } | null {
    const el = stage.current;
    if (!el || !res) return null;
    const r = el.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * res.w, y: ((e.clientY - r.top) / r.height) * res.h };
  }

  function down(e: React.PointerEvent) {
    const p = natural(e);
    if (!p || !res) return;
    const i = topLayerAt(hits(), p.x, p.y);
    setPick(i);
    if (i <= 0) return;
    drag.current = { i, x: p.x, y: p.y, dx: res.layers[i].dx, dy: res.layers[i].dy };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  function move(e: React.PointerEvent) {
    const d = drag.current;
    const p = d && natural(e);
    if (!d || !p) return;
    setRes((r) => (r ? { ...r, layers: r.layers.map((l, i) => (i === d.i ? { ...l, dx: Math.round(d.dx + p.x - d.x), dy: Math.round(d.dy + p.y - d.y) } : l)) } : r));
  }

  const setLayers = (f: (ls: Live[]) => Live[]) => setRes((r) => (r ? { ...r, layers: f(r.layers) } : r));

  async function download() {
    if (!res) return;
    const c = document.createElement("canvas");
    c.width = res.w;
    c.height = res.h;
    const g = c.getContext("2d");
    if (!g) return;
    for (const l of res.layers) if (l.visible) g.drawImage(await loadImage(l.image), l.x0 + l.dx, l.y0 + l.dy, l.w, l.h);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `layers-${res.w}x${res.h}.png`;
    a.click();
  }

  useEffect(() => {
    const up = () => (drag.current = null);
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, []);

  const sel = res && pick >= 0 ? res.layers[pick] : null;
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-muted">방식</span>
        {METHODS.map((m) => (
          <button key={m.id} type="button" onClick={() => setMethod(m.id)} aria-pressed={method === m.id} className={chip(method === m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-muted">예시</span>
        {SAMPLES.map((s) => (
          <button key={s.src} type="button" className={chip(false)} onClick={() => void fetch(s.src).then((r) => r.blob()).then(readFile).then(choose).catch(() => setMsg("그림을 읽지 못했어요."))}>
            {s.label}
          </button>
        ))}
        <label className="text-sm text-muted">
          또는 직접 올리기
          <input type="file" accept="image/jpeg,image/png,image/webp" className="block text-sm text-ink" onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f).then(choose).catch(() => setMsg("그림을 읽지 못했어요.")); }} />
        </label>
      </div>
      {method === "fullres" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-muted">배경 메우기</span>
          {PLATES.map((p) => (
            <button key={p.id} type="button" onClick={() => setPlateMode(p.id)} aria-pressed={plateMode === p.id} className={chip(plateMode === p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {method === "layers" && (
          <>
            <span className="mr-1 text-sm text-muted">레이어 수</span>
            {COUNTS.map((n) => (
              <button key={n} type="button" onClick={() => setCount(n)} aria-pressed={count === n} className={chip(count === n)}>
                {n}
              </button>
            ))}
          </>
        )}
        <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={200} placeholder={method === "fullres" ? "특히 옮기고 싶은 것 (선택)" : "그림 설명 (선택, 영어)"} className="h-10 min-w-0 flex-1 rounded-btn border border-line px-3 text-sm" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- 고른 그림 미리보기 (data URL, 저장하지 않음) */}
        {image && <img src={image} alt="나눌 그림" className="h-24 w-auto rounded-btn border border-line-soft" />}
        {source && <span className="text-sm text-muted tabular-nums">{`${source.w}×${source.h}`}</span>}
        <button type="button" onClick={() => void run()} disabled={busy || !image} className="h-11 rounded-btn bg-brand-700 px-5 text-sm font-semibold text-white disabled:bg-brand-300">
          {busy ? "나누는 중…" : "레이어로 나누기"}
        </button>
        {msg && <span className="text-sm text-danger">{msg}</span>}
      </div>

      {res && res.layers.length > 0 && (
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="w-full max-w-[520px] shrink-0">
            <div ref={stage} onPointerDown={down} onPointerMove={move} className="relative w-full touch-none select-none overflow-hidden rounded-btn border border-line bg-subtle" style={{ aspectRatio: `${res.w} / ${res.h}` }}>
              {res.layers.map((l, i) =>
                l.visible ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 레이어 그림 (data URL)
                  <img key={i} src={l.image} alt="" draggable={false} className="pointer-events-none absolute max-w-none" style={{ left: pct(l.x0 + l.dx, res.w), top: pct(l.y0 + l.dy, res.h), width: pct(l.w, res.w), height: pct(l.h, res.h) }} />
                ) : null,
              )}
              {sel?.box && pick > 0 && (
                <span className="pointer-events-none absolute border-2 border-brand-500" style={{ left: pct(sel.x0 + sel.dx + sel.box.x, res.w), top: pct(sel.y0 + sel.dy + sel.box.y, res.h), width: pct(sel.box.w, res.w), height: pct(sel.box.h, res.h) }} />
              )}
            </div>
            {res.plates && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-sm text-muted">배경</span>
                {(["eraser", "ai"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={platePick === k}
                    className={chip(platePick === k)}
                    onClick={() => {
                      setPlatePick(k);
                      setLayers((ls) => ls.map((l, i) => (i === 0 && res.plates ? { ...l, image: res.plates[k] } : l)));
                    }}
                  >
                    {k === "eraser" ? "지우개 모델" : "AI 다시 그리기"}
                  </button>
                ))}
              </div>
            )}
            <p className="mt-2 text-sm text-muted tabular-nums">{res.note}</p>
            <p className="text-sm text-muted">그림을 눌러 고르고 끌어 옮기기 · 맨 아래(배경)는 고정</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={chip(false)} onClick={() => setLayers((ls) => ls.map((l) => ({ ...l, dx: 0, dy: 0, visible: true })))}>
                원래대로
              </button>
              <button type="button" className={chip(false)} onClick={() => void download()}>
                {`합친 그림 다운로드 (${res.w}×${res.h})`}
              </button>
            </div>
          </div>
          {res.plates && (
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
              {(["eraser", "ai"] as const).map((k) => (
                <figure key={k} className="space-y-1">
                  {/* eslint-disable-next-line @next/next/no-img-element -- 배경 비교 (data URL) */}
                  <img src={res.plates?.[k]} alt={k} className="w-full rounded-btn border border-line" />
                  <figcaption className="text-sm text-muted">{k === "eraser" ? "지우개 모델 배경" : "AI 다시 그리기 배경"}</figcaption>
                </figure>
              ))}
            </div>
          )}
          <ol className="grid min-w-0 flex-1 grid-cols-2 gap-3 sm:grid-cols-3">
            {res.layers
              .map((l, i) => ({ l, i }))
              .reverse()
              .map(({ l, i }) => (
                <li key={i} className={`rounded-btn border p-2 ${pick === i ? "border-ink" : "border-line"}`}>
                  <button type="button" onClick={() => setPick(i)} className="block w-full">
                    <span className="flex aspect-square items-center justify-center overflow-hidden rounded-btn bg-subtle">
                      {/* eslint-disable-next-line @next/next/no-img-element -- 레이어 그림 (data URL) */}
                      <img src={l.image} alt={l.label} className="max-h-full max-w-full object-contain" />
                    </span>
                  </button>
                  <label className="mt-2 flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">{l.label}</span>
                    <input type="checkbox" checked={l.visible} onChange={(e) => setLayers((ls) => ls.map((x, j) => (j === i ? { ...x, visible: e.target.checked } : x)))} aria-label={`${l.label} 보이기`} />
                  </label>
                  <span className="block text-xs text-muted tabular-nums">{`${l.w}×${l.h} · ${Math.round(l.cover * 100)}%`}</span>
                </li>
              ))}
          </ol>
        </div>
      )}
    </div>
  );
}
