"use client";

import { useEffect, useRef, useState } from "react";
import { Rect, Stage, Transformer } from "react-konva";
import { SharpLayer } from "./SharpLayer";
import type Konva from "konva";
import {
  BANNER_SIZES,
  BANNER_TEMPLATES,
  exportPixels,
  fitLayers,
  layoutFor,
  type BannerSize,
  type BannerTemplate,
  type ImageLayer,
  type Layer,
  type TextLayer,
} from "./templates";
import { LayerNode, solidOf } from "./nodes";
import { clearDraft, peekDraft } from "./draft";
import { FONT_LABELS, canvasSansFamily, loadCanvasSans } from "./fonts";

/**
 * 배너 편집기 (캔바처럼 직접 고치기).
 * - 템플릿·크기 고르기 → 글자/도형/사진을 눌러 고치기 → 끌어서 옮기기, 모서리로 크기 바꾸기 → PNG 내려받기
 * - 모든 작업은 브라우저 안에서만 한다 (서버에 아무것도 보내지 않음).
 */

const COLORS = ["#191f28", "#ffffff", "#f37021", "#2f5d50", "#c9a77c", "#e85d75", "#3182f6", "#f3efe8", "#4e5968"];

const FRAME_SHAPES = [
  { id: "rect", label: "사각" },
  { id: "round", label: "둥근" },
  { id: "circle", label: "원" },
  { id: "arch", label: "아치" },
] as const;

const DEFAULT_SIZE = BANNER_SIZES.find((s) => s.id === "a3") ?? BANNER_SIZES[0];
/** 화면에서 캔버스가 차지할 최대 높이 (X배너처럼 긴 크기도 한눈에 보이게) */
const MAX_VIEW_HEIGHT = 620;

export default function BannerEditor() {
  // 자동 제작에서 고른 시안이 있으면 그걸로 시작한다
  const [draft] = useState(() => peekDraft());
  const [template, setTemplate] = useState<BannerTemplate | null>(draft ? null : BANNER_TEMPLATES[0]);
  const [size, setSize] = useState<BannerSize>(draft?.size ?? DEFAULT_SIZE);
  const [background, setBackground] = useState(draft?.background ?? BANNER_TEMPLATES[0].background);
  const [layers, setLayers] = useState<Layer[]>(() => draft?.layers ?? layoutFor(BANNER_TEMPLATES[0], DEFAULT_SIZE));
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 사이트 글꼴(G마켓 산스)을 캔버스에서도 쓰기 (이 컴포넌트는 브라우저에서만 그려짐)
  const [fontFamily] = useState(() => canvasSansFamily());
  const [fontTick, setFontTick] = useState(0);
  const [boxWidth, setBoxWidth] = useState(360);
  const [canUndo, setCanUndo] = useState({ undo: false, redo: false });

  // 되돌리기 기록: 바뀐 뒤 0.4초 동안 더 바뀌지 않으면 한 단계로 묶어 저장한다 (글자 입력·끌기가 한 번에 한 단계)
  // 템플릿·크기를 바꾼 것도 되돌릴 수 있게 size·template 을 같이 남긴다 (글·끌기만 바꾼 단계에는 없음)
  type Snap = { layers: Layer[]; background: string; size?: BannerSize; template?: BannerTemplate | null };
  const hist = useRef<{ past: Snap[]; future: Snap[]; base: Snap | null; pending: Snap | null; timer?: number; skip: boolean }>({
    past: [],
    future: [],
    base: null,
    pending: null,
    skip: true,
  });
  const clipboard = useRef<Layer | null>(null);

  const stageRef = useRef<Konva.Stage>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const scale = Math.min(boxWidth / size.width, MAX_VIEW_HEIGHT / size.height);
  const out = exportPixels(size);
  const selected = layers.find((l) => l.id === selectedId) ?? null;

  useEffect(() => {
    if (draft) clearDraft();
  }, [draft]);

  // 글꼴이 다 내려받아지면 다시 그리기
  useEffect(() => {
    // 글자 폭을 새 글꼴로 다시 재도록 캔버스 글자를 한 번 새로 만든다
    loadCanvasSans(fontFamily)
      .then(() => document.fonts.ready)
      .then(() => setFontTick((t) => t + 1));
  }, [fontFamily]);

  // 화면 폭에 맞춰 캔버스 크기 조정
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxWidth(Math.min(el.clientWidth - 32, 560)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 선택한 요소에 크기 조절 상자 붙이기
  useEffect(() => {
    const tr = trRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const node = selectedId ? stage.findOne(`#${selectedId}`) : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [selectedId, layers]);

  useEffect(() => {
    const h = hist.current;
    const cur = { layers, background };
    if (h.base && h.base.layers === layers && h.base.background === background) return; // 실제로 바뀐 게 없음
    if (h.skip) {
      h.skip = false;
      h.base = cur;
      return;
    }
    if (h.timer) window.clearTimeout(h.timer);
    else h.pending = h.base;
    h.timer = window.setTimeout(() => {
      if (h.pending) h.past.push(h.pending);
      if (h.past.length > 50) h.past.shift();
      h.future = [];
      h.base = cur;
      h.pending = null;
      h.timer = undefined;
      setCanUndo({ undo: h.past.length > 0, redo: false });
    }, 400);
  }, [layers, background]);

  /** 아직 묶이지 않은 변경을 지금 기록으로 넘긴다 */
  function flushHistory() {
    const h = hist.current;
    if (!h.timer) return;
    window.clearTimeout(h.timer);
    h.timer = undefined;
    if (h.pending) h.past.push(h.pending);
    h.pending = null;
    h.future = [];
    h.base = { layers, background };
  }

  function restore(snap: Snap) {
    hist.current.skip = true;
    hist.current.base = snap;
    setLayers(snap.layers);
    setBackground(snap.background);
    if (snap.size) setSize(snap.size);
    if (snap.template !== undefined) setTemplate(snap.template);
    setSelectedId((id) => (snap.layers.some((l) => l.id === id) ? id : null));
  }

  function undo() {
    flushHistory();
    const h = hist.current;
    const prev = h.past.pop();
    if (!prev) return;
    h.future.push({ layers, background, size, template });
    restore(prev);
    setCanUndo({ undo: h.past.length > 0, redo: true });
  }

  function redo() {
    const h = hist.current;
    const next = h.future.pop();
    if (!next) return;
    h.past.push({ layers, background, size, template });
    restore(next);
    setCanUndo({ undo: true, redo: h.future.length > 0 });
  }

  function copySelected() {
    const l = layers.find((x) => x.id === selectedId);
    if (l) clipboard.current = l;
  }

  function paste() {
    flushHistory(); // 이 동작은 따로 한 단계로 되돌릴 수 있게
    const l = clipboard.current;
    if (!l) return;
    const id = `${l.kind}-${Date.now()}`;
    const copy = { ...l, id, x: l.x + 30, y: l.y + 30 } as Layer;
    clipboard.current = copy; // 여러 번 붙이면 계속 조금씩 비켜서 놓이게
    setLayers((prev) => [...prev, copy]);
    setSelectedId(id);
  }

  function duplicate() {
    copySelected();
    paste();
  }

  // 키보드: 되돌리기/다시하기, 복사/붙여넣기/복제, 지우기, 화살표로 옮기기
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && k === "y") {
        e.preventDefault();
        redo();
      } else if (mod && k === "c") copySelected();
      else if (mod && k === "v") {
        e.preventDefault();
        paste();
      } else if (mod && k === "d") {
        e.preventDefault();
        duplicate();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        removeSelected();
      } else if (e.key === "Escape") setSelectedId(null);
      else if (selectedId && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const l = layers.find((x) => x.id === selectedId);
        if (!l) return;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        update(l.id, { x: l.x + dx, y: l.y + dy });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function applyTemplate(t: BannerTemplate, s: BannerSize) {
    // 템플릿을 바꿔도 되돌리기로 돌아올 수 있게 지금 모습을 기록에 넣는다
    flushHistory();
    const h = hist.current;
    h.past.push({ layers, background, size, template });
    if (h.past.length > 50) h.past.shift();
    h.future = [];
    h.skip = true;
    setCanUndo({ undo: true, redo: false });
    // 지금 쓰던 사진(AI 사진·올린 사진)은 새 템플릿의 빈 사진 칸으로 옮긴다
    const photo = layers.filter((l): l is ImageLayer => l.kind === "image" && Boolean(l.src)).sort((a, b) => b.width * b.height - a.width * a.height)[0]?.src ?? null;
    const next = layoutFor(t, s).map((l) => (photo && l.kind === "image" && !l.src ? { ...l, src: photo } : l));
    setTemplate(t);
    setSize(s);
    setBackground(t.background);
    setLayers(next);
    setSelectedId(null);
  }

  /** 자동 제작 시안은 템플릿이 없으므로 지금 배치를 새 크기에 맞춰 늘이고 줄인다 */
  function resizeDraft(s: BannerSize) {
    flushHistory();
    setLayers((prev) => fitLayers({ w: size.width, h: size.height, layers: prev }, s));
    setSize(s);
    setSelectedId(null);
  }

  function update(id: string, patch: Partial<Layer>) {
    setLayers((prev) => prev.map((l) => (l.id === id ? ({ ...l, ...patch } as Layer) : l)));
  }

  function addText() {
    flushHistory(); // 이 동작은 따로 한 단계로 되돌릴 수 있게
    const id = `text-${Date.now()}`;
    setLayers((prev) => [
      ...prev,
      { id, kind: "text", text: "새 글자", x: 140, y: size.height / 2 - 40, width: 800, fontSize: 64, fontWeight: "700", fill: "#191f28", align: "center" },
    ]);
    setSelectedId(id);
  }

  function addPhoto(file: File) {
    flushHistory(); // 이 동작은 따로 한 단계로 되돌릴 수 있게
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      // 사진 자리(또는 사진)를 고른 상태면 그 자리에 넣는다
      const target = layers.find((l) => l.id === selectedId && l.kind === "image");
      if (target) {
        update(target.id, { src: String(reader.result) } as Partial<Layer>);
        return;
      }
      const id = `photo-${Date.now()}`;
      setLayers((prev) => [...prev, { id, kind: "image", src: String(reader.result), x: 240, y: 240, width: 600, height: 600 }]);
      setSelectedId(id);
    };
    reader.readAsDataURL(file);
  }

  function removeSelected() {
    flushHistory(); // 이 동작은 따로 한 단계로 되돌릴 수 있게
    if (!selectedId) return;
    setLayers((prev) => prev.filter((l) => l.id !== selectedId));
    setSelectedId(null);
  }

  /** 레이어 순서 바꾸기: front=맨 앞, forward=한 칸 앞, backward=한 칸 뒤, back=맨 뒤 */
  function arrange(to: "front" | "forward" | "backward" | "back") {
    flushHistory(); // 이 동작은 따로 한 단계로 되돌릴 수 있게
    if (!selectedId) return;
    setLayers((prev) => {
      const i = prev.findIndex((l) => l.id === selectedId);
      if (i < 0) return prev;
      const next = [...prev];
      const [item] = next.splice(i, 1);
      const j = to === "front" ? next.length : to === "back" ? 0 : to === "forward" ? Math.min(i + 1, next.length) : Math.max(i - 1, 0);
      next.splice(j, 0, item);
      return next;
    });
  }

  /** 실제 인쇄 크기(dpi 반영)로 내려받기. 인쇄소에는 JPG, 투명 배경이 필요하면 PNG */
  function download(format: "jpg" | "png") {
    setSelectedId(null);
    setSaving(true);
    // 선택 상자가 사라진 다음 그린다
    requestAnimationFrame(async () => {
      try {
        const stage = stageRef.current;
        if (!stage) return;
        const blob = (await stage.toBlob({
          pixelRatio: out.w / (size.width * scale),
          mimeType: format === "jpg" ? "image/jpeg" : "image/png",
          quality: 0.95,
        })) as Blob | null;
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `banner-${size.id}-${out.w}x${out.h}.${format}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      } finally {
        setSaving(false);
      }
    });
  }

  /** 사진을 배경 전체로: 지금 틀을 기억해 두고, 캔버스 전체 크기로 키워 배경 바로 위로 보낸다 */
  function fillBackground(l: ImageLayer) {
    flushHistory();
    const savedFrame = { x: l.x, y: l.y, width: l.width, height: l.height, cornerRadius: l.cornerRadius, rotation: l.rotation, stroke: l.stroke, strokeWidth: l.strokeWidth };
    setLayers((prev) => {
      const rest = prev.filter((x) => x.id !== l.id);
      const full = { ...l, savedFrame, x: 0, y: 0, width: size.width, height: size.height, cornerRadius: 0, rotation: 0, stroke: undefined, strokeWidth: undefined } as Layer;
      const bgIndex = rest.findIndex((x) => x.id === "bg");
      rest.splice(bgIndex + 1, 0, full);
      return rest;
    });
  }

  function restoreFrame(l: ImageLayer) {
    if (!l.savedFrame) return;
    flushHistory();
    update(l.id, { ...l.savedFrame, savedFrame: undefined } as Partial<Layer>);
  }

  function setFrameShape(l: ImageLayer, shape: (typeof FRAME_SHAPES)[number]["id"]) {
    flushHistory();
    const m = Math.min(l.width, l.height);
    if (shape === "rect") update(l.id, { cornerRadius: 0 } as Partial<Layer>);
    if (shape === "round") update(l.id, { cornerRadius: m * 0.08 } as Partial<Layer>);
    if (shape === "circle") update(l.id, { width: m, height: m, cornerRadius: m / 2 } as Partial<Layer>);
    if (shape === "arch") update(l.id, { cornerRadius: [l.width / 2, l.width / 2, m * 0.04, m * 0.04] } as Partial<Layer>);
  }

  /** 배경색: 템플릿의 배경 판(bg)이 있으면 그 색을 바꾼다 */
  const bgLayer = layers.find((l) => l.id === "bg");
  function setBg(color: string) {
    if (bgLayer) update("bg", { fill: color } as Partial<Layer>);
    else setBackground(color);
  }

  const canvas = layers.map((l) => (
    <LayerNode key={l.id} layer={l} fontFamily={fontFamily} onSelect={() => setSelectedId(l.id)} onChange={(patch) => update(l.id, patch)} />
  ));

  return (
    <div className="mx-auto grid max-w-[1120px] gap-6 px-5 py-8 lg:grid-cols-[240px_1fr_300px]">
      {/* 왼쪽: 템플릿·크기 */}
      <aside className="space-y-6">
        <div>
          <p className="mb-2 text-sm font-bold">템플릿</p>
          <div className="grid grid-cols-4 gap-2 lg:grid-cols-2">
            {BANNER_TEMPLATES.map((t) => (
              <button
                key={t.id}
                onClick={() => applyTemplate(t, size)}
                className={`press rounded-btn border p-2 text-sm ${t.id === template?.id ? "border-brand-500 ring-2 ring-brand-500/20" : "border-line-soft"}`}
              >
                <TemplateThumb key={fontTick} template={t} size={size} fontFamily={fontFamily} />
                {t.name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">크기</p>
          {(["print", "online"] as const).map((g) => (
            <div key={g} className="mb-3">
              <p className="mb-1.5 text-xs text-muted">{g === "print" ? "인쇄용" : "온라인용"}</p>
              <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
                {BANNER_SIZES.filter((s) => s.group === g).map((s) => (
                  <button
                    key={s.id}
                    onClick={() => (template ? applyTemplate(template, s) : resizeDraft(s))}
                    className={`press rounded-btn border px-3 py-2 text-left text-sm ${s.id === size.id ? "border-brand-500 bg-brand-50 font-bold" : "border-line-soft"}`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* 가운데: 캔버스 */}
      <section>
        <div className="mb-3 flex flex-wrap gap-2">
          <button onClick={undo} disabled={!canUndo.undo} className="press rounded-btn border border-line px-3 py-2 text-sm disabled:opacity-40" title="되돌리기 (Ctrl+Z)">
            ↶ 되돌리기
          </button>
          <button onClick={redo} disabled={!canUndo.redo} className="press rounded-btn border border-line px-3 py-2 text-sm disabled:opacity-40" title="다시하기 (Ctrl+Shift+Z)">
            ↷ 다시하기
          </button>
          <span className="ml-auto self-center text-xs text-muted">
            {size.mm ? `${size.mm.w}×${size.mm.h}mm · 내려받기 ${out.w}×${out.h}px (${out.dpi}dpi)` : `${out.w}×${out.h}px`}
          </span>
        </div>
        <div ref={wrapRef} className="flex justify-center rounded-card bg-subtle p-4">
          <div className="relative shadow-lg">
            {selected && (
              <div
                className="absolute z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-btn border border-line-soft bg-white p-1 shadow-lg"
                style={{
                  left: Math.min(Math.max((selected.x + selected.width / 2) * scale, 150), size.width * scale - 150),
                  top: Math.max(selected.y * scale - 48, 4),
                }}
              >
                <ToolButton label="맨 앞으로" onClick={() => arrange("front")}>⤒</ToolButton>
                <ToolButton label="앞으로" onClick={() => arrange("forward")}>↑</ToolButton>
                <ToolButton label="뒤로" onClick={() => arrange("backward")}>↓</ToolButton>
                <ToolButton label="맨 뒤로" onClick={() => arrange("back")}>⤓</ToolButton>
                <span className="mx-1 h-5 w-px bg-line-soft" />
                <ToolButton label="복제 (Ctrl+D)" onClick={duplicate}>⧉</ToolButton>
                <ToolButton label="삭제 (Delete)" onClick={removeSelected} danger>🗑</ToolButton>
              </div>
            )}
            <Stage
              ref={stageRef}
              width={size.width * scale}
              height={size.height * scale}
              scaleX={scale}
              scaleY={scale}
              onMouseDown={(e) => e.target === e.target.getStage() && setSelectedId(null)}
              onTouchStart={(e) => e.target === e.target.getStage() && setSelectedId(null)}
            >
              <SharpLayer key={fontTick}>
                <Rect x={0} y={0} width={size.width} height={size.height} fill={background} onClick={() => setSelectedId(null)} onTap={() => setSelectedId(null)} />
                {canvas}
                <Transformer
                  ref={trRef}
                  rotateEnabled={!selected?.locked}
                  resizeEnabled={!selected?.locked}
                  keepRatio={selected?.kind === "text" || selected?.kind === "path" || selected?.kind === "ellipse"}
                  rotationSnaps={[0, 90, 180, 270]}
                />
              </SharpLayer>
            </Stage>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={addText} className="press rounded-btn border border-line px-4 py-3 text-sm">+ 글자</button>
          <button onClick={() => fileRef.current?.click()} className="press rounded-btn border border-line px-4 py-3 text-sm">+ 사진</button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && addPhoto(e.target.files[0])} />
          <div className="ml-auto flex gap-2">
            <button onClick={() => download("png")} disabled={saving} className="press rounded-btn border border-line px-4 py-3 text-sm disabled:opacity-50">
              PNG
            </button>
            <button onClick={() => download("jpg")} disabled={saving} className="press rounded-btn bg-brand-700 hover:bg-brand-800 active:bg-brand-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-50">
              {saving ? "만드는 중…" : size.mm ? "인쇄용 JPG 내려받기" : "JPG 내려받기"}
            </button>
          </div>
        </div>
      </section>

      {/* 오른쪽: 선택한 요소 고치기 */}
      <aside className="rounded-card border border-line-soft p-5">
        {!selected && (
          <div className="space-y-4">
            <p className="text-sm font-bold">배경색</p>
            <ColorRow value={bgLayer && "fill" in bgLayer ? solidOf(bgLayer.fill as never) : background} onChange={setBg} />
            <p className="text-sm leading-relaxed text-muted">글자·도형·사진을 누르면 여기서 고칠 수 있어요. 끌어서 옮기고, 모서리를 당겨 크기를 바꿔요.</p>
          </div>
        )}
        {selected?.kind === "text" && (
          <TextPanel layer={selected} onChange={(p) => update(selected.id, p)} />
        )}
        {(selected?.kind === "rect" || selected?.kind === "ellipse" || selected?.kind === "path") && (
          <div className="space-y-4">
            <p className="text-sm font-bold">{selected.id === "bg" ? "배경" : selected.kind === "path" ? "장식" : "도형"} 색</p>
            <ColorRow value={solidOf(selected.fill)} onChange={(fill) => update(selected.id, { fill } as Partial<Layer>)} />
            <OpacitySlider value={selected.opacity ?? 1} onChange={(opacity) => update(selected.id, { opacity })} />
          </div>
        )}
        {selected?.kind === "image" && (
          <div className="space-y-4">
            <p className="text-sm font-bold">사진</p>
            <button onClick={() => fileRef.current?.click()} className="press w-full rounded-btn bg-brand-700 hover:bg-brand-800 active:bg-brand-900 py-3 text-sm font-medium text-white">
              {selected.src ? "사진 바꾸기" : "사진 넣기"}
            </button>
            {selected.savedFrame ? (
              <button onClick={() => restoreFrame(selected)} className="press w-full rounded-btn border border-line py-3 text-sm">
                원래 틀로 되돌리기
              </button>
            ) : (
              <button onClick={() => fillBackground(selected)} className="press w-full rounded-btn border border-line py-3 text-sm">
                배경 전체로 채우기
              </button>
            )}
            {!selected.savedFrame && (
              <div>
                <p className="mb-1.5 text-sm text-muted">틀 모양</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {FRAME_SHAPES.map((f) => (
                    <button key={f.id} onClick={() => setFrameShape(selected, f.id)} className="press rounded-btn bg-subtle py-2 text-xs hover:bg-line-soft">
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {selected.src && (
              <div className="space-y-3">
                <RangeRow label="확대" min={100} max={300} value={Math.round((selected.zoom ?? 1) * 100)} unit="%" onChange={(v) => update(selected.id, { zoom: v / 100 } as Partial<Layer>)} />
                <RangeRow label="가로 위치" min={0} max={100} value={Math.round((selected.focusX ?? 0.5) * 100)} onChange={(v) => update(selected.id, { focusX: v / 100 } as Partial<Layer>)} />
                <RangeRow label="세로 위치" min={0} max={100} value={Math.round((selected.focusY ?? 0.5) * 100)} onChange={(v) => update(selected.id, { focusY: v / 100 } as Partial<Layer>)} />
              </div>
            )}
            <OpacitySlider value={selected.opacity ?? 1} onChange={(opacity) => update(selected.id, { opacity })} />
            <p className="text-xs text-muted">올린 사진은 이 브라우저 안에서만 쓰여요.</p>
          </div>
        )}
      </aside>
    </div>
  );
}

function ColorRow({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {COLORS.map((c) => (
        <button
          key={c}
          onClick={() => onChange(c)}
          aria-label={`색 ${c}`}
          className={`press h-8 w-8 rounded-full border ${value === c ? "ring-2 ring-brand-500 ring-offset-2" : "border-line"}`}
          style={{ background: c }}
        />
      ))}
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-8 cursor-pointer rounded" aria-label="직접 고르기" />
    </div>
  );
}

function TextPanel({ layer, onChange }: { layer: TextLayer; onChange: (p: Partial<TextLayer>) => void }) {
  return (
    <div className="space-y-4">
      <p className="text-sm font-bold">글자</p>
      <textarea
        value={layer.text}
        onChange={(e) => onChange({ text: e.target.value })}
        rows={3}
        className="w-full rounded-btn border border-line p-3 text-base"
      />
      <div>
        <p className="mb-1.5 text-sm text-muted">크기 {layer.fontSize}</p>
        <input type="range" min={20} max={180} value={layer.fontSize} onChange={(e) => onChange({ fontSize: Number(e.target.value) })} className="w-full" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(["sans", "gothic", "serif", "round", "latin"] as const).map((f) => (
          <button key={f} onClick={() => onChange({ font: f })} className={`press rounded-btn py-2 text-sm ${(layer.font ?? "sans") === f ? "bg-brand-700 hover:bg-brand-800 active:bg-brand-900 text-white" : "bg-subtle"}`}>
            {FONT_LABELS[f]}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        {(["300", "500", "700"] as const).map((w) => (
          <button key={w} onClick={() => onChange({ fontWeight: w })} className={`press flex-1 rounded-btn py-2 text-sm ${layer.fontWeight === w ? "bg-brand-700 hover:bg-brand-800 active:bg-brand-900 text-white" : "bg-subtle"}`}>
            {w === "300" ? "얇게" : w === "500" ? "보통" : "굵게"}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        {(["left", "center", "right"] as const).map((a) => (
          <button key={a} onClick={() => onChange({ align: a })} className={`press flex-1 rounded-btn py-2 text-sm ${layer.align === a ? "bg-brand-700 hover:bg-brand-800 active:bg-brand-900 text-white" : "bg-subtle"}`}>
            {a === "left" ? "왼쪽" : a === "center" ? "가운데" : "오른쪽"}
          </button>
        ))}
      </div>
      <div>
        <p className="mb-1.5 text-sm text-muted">글자색</p>
        <ColorRow value={layer.fill} onChange={(fill) => onChange({ fill })} />
      </div>
    </div>
  );
}

function ToolButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`press flex h-8 w-8 items-center justify-center rounded-btn text-base hover:bg-subtle ${danger ? "text-danger" : "text-ink"}`}
    >
      {children}
    </button>
  );
}

function OpacitySlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-sm text-muted">투명도 {Math.round(value * 100)}%</p>
      <input type="range" min={10} max={100} value={Math.round(value * 100)} onChange={(e) => onChange(Number(e.target.value) / 100)} className="w-full" />
    </div>
  );
}

/** 템플릿 미리보기 (실제 디자인을 작게 그림) */
function TemplateThumb({ template, size, fontFamily }: { template: BannerTemplate; size: BannerSize; fontFamily: string }) {
  const box = 96;
  const k = Math.min(box / size.width, box / size.height);
  const layers = layoutFor(template, size);
  return (
    <span className="mb-1.5 flex h-[96px] items-center justify-center overflow-hidden rounded-btn bg-subtle">
      <Stage width={size.width * k} height={size.height * k} scaleX={k} scaleY={k} listening={false}>
        <SharpLayer listening={false}>
          <Rect width={size.width} height={size.height} fill={template.background} />
          {layers.map((l) => (
            <LayerNode key={l.id} layer={l} fontFamily={fontFamily} interactive={false} />
          ))}
        </SharpLayer>
      </Stage>
    </span>
  );
}

function RangeRow({ label, min, max, value, unit = "", onChange }: { label: string; min: number; max: number; value: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <div>
      <p className="mb-1 text-sm text-muted">
        {label} {unit ? `${value}${unit}` : ""}
      </p>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
    </div>
  );
}
