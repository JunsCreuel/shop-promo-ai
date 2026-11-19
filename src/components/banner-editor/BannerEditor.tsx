"use client";

import { useEffect, useRef, useState } from "react";
import { Rect, Stage, Transformer } from "react-konva";
import { SharpLayer } from "./SharpLayer";
import type Konva from "konva";
import {
  BANNER_SIZES,
  BANNER_TEMPLATES,
  exportPixels,
  sizeById,
  screenPixels,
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
import { FONT_LABELS, canvasSansFamily, fontFamilyOf, loadCanvasSans, loadFontFor } from "./fonts";
import Link from "next/link";
import { HOME_HREF } from "@/config/site";
import { Logo } from "@/components/ui/Logo";
import { loadDesign, saveDesign } from "../auto-banner/designsClient";
import { WATERMARK_BG, addWatermark } from "./watermark";
import { InlineText } from "../auto-banner/LiveCanvas";
import { CREDIT_COST, fmtCredits, perkLabel } from "@/lib/credits/plans";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { FixOverlay, strokesToMask, type FixTool, type Stroke } from "./FixTools";
import { elapsedLabel } from "../auto-banner/makeSteps";

/** 그라데이션 글자를 처음 켤 때 끝 색 (브랜드 주황, 칸에서 바로 바꿀 수 있다) */
const GRADIENT_TO = "#f37021";
/** 어두운 색인지 (테두리 색을 반대로 고르려고) */
function isDark(hex: string): boolean {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140;
}

/**
 * 배너 편집기 (캔바처럼). 화면 전체를 쓴다.
 * - 위: 제목·되돌리기·크기·저장 상태·내려받기 / 왼쪽: 아이콘 메뉴(템플릿·글자·사진·배경·크기)와 펼침 패널
 * - 가운데: 캔버스(화면에 맞춤·확대) / 선택하면 위쪽 도구 줄에 그 요소의 글꼴·크기·색·정렬·순서·복제·지우기
 * - 고친 것은 내 디자인에 자동 저장한다 (사진은 서버 Storage, /api/designs).
 */

const COLORS = ["#191f28", "#ffffff", "#f37021", "#2f5d50", "#c9a77c", "#e85d75", "#3182f6", "#f3efe8", "#4e5968"];

const FRAME_SHAPES = [
  { id: "rect", label: "사각" },
  { id: "round", label: "둥근" },
  { id: "circle", label: "원" },
  { id: "arch", label: "아치" },
] as const;

const DEFAULT_SIZE = BANNER_SIZES.find((s) => s.id === "a3") ?? BANNER_SIZES[0];
type Panel = "template" | "text" | "photo" | "background" | "size" | "fix";
const PANELS: { id: Panel; label: string; icon: React.ReactNode }[] = [
  { id: "template", label: "템플릿", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg> },
  { id: "text", label: "글자", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 6V4h14v2M12 4v16M9 20h6" /></svg> },
  { id: "photo", label: "사진", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg> },
  { id: "background", label: "배경", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5Z" fill="currentColor" /></svg> },
  { id: "size", label: "크기", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg> },
];
/** 고치기 (원본 크기로 나눈 디자인에만, 2026-11-19 지우개 · 이것도 떼기) */
const FIX_PANEL: { id: Panel; label: string; icon: React.ReactNode } = {
  id: "fix",
  label: "고치기",
  icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 5 4 4L9 19H5v-4L15 5Z" /><path d="M13 7l4 4" /></svg>,
};

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(b);
  });
}

const TEXT_PRESETS: { label: string; layer: Partial<TextLayer> }[] = [
  { label: "제목 추가", layer: { text: "제목을 입력하세요", fontSize: 96, fontWeight: "800" } },
  { label: "부제 추가", layer: { text: "부제를 입력하세요", fontSize: 56, fontWeight: "500" } },
  { label: "본문 추가", layer: { text: "본문을 입력하세요", fontSize: 36, fontWeight: "400" } },
];

/** hq: 인쇄용 고화질을 쓸 수 있는지 (유료 요금제·관리자). 못 쓰면 메뉴에 perkLabel("printHq") */
export default function BannerEditor({
  designId: initialDesignId = null,
  hq = false,
  watermark = false,
  screenOnly = false,
}: {
  designId?: string | null;
  hq?: boolean;
  watermark?: boolean;
  /** 화면용 PNG 만 (긴 변 2000px) — 2026-11-18 요금제부터는 이런 요금제가 없음 */
  screenOnly?: boolean;
}) {
  // 자동 제작에서 고른 시안이 있으면 그걸로 시작한다
  const [draft] = useState(() => peekDraft());
  const [panel, setPanel] = useState<Panel | null>(draft ? null : "template");
  const [title, setTitle] = useState(draft?.title ?? "새 디자인");
  const [zoom, setZoom] = useState<number | null>(null); // null 이면 화면에 맞춤
  const designIdRef = useRef<string | null>(draft?.designId ?? initialDesignId);
  const uploaded = useRef(new Map<string, string>());
  const lastSaved = useRef("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(draft?.designId ? "saved" : "idle");
  const [dlMsg, setDlMsg] = useState<string | null>(null);
  const { save: saveImages, retry: saveRetry } = useSaveFiles();
  const [template, setTemplate] = useState<BannerTemplate | null>(draft ? null : BANNER_TEMPLATES[0]);
  const [size, setSize] = useState<BannerSize>(draft?.size ?? DEFAULT_SIZE);
  const [background, setBackground] = useState(draft?.background ?? BANNER_TEMPLATES[0].background);
  const [layers, setLayers] = useState<Layer[]>(() => draft?.layers ?? layoutFor(BANNER_TEMPLATES[0], DEFAULT_SIZE));
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 그 자리에서 고치는 중인 글
  const [editing, setEditing] = useState<string | null>(null);
  // 사이트 글꼴(G마켓 산스)을 캔버스에서도 쓰기 (이 컴포넌트는 브라우저에서만 그려짐)
  const [fontFamily] = useState(() => canvasSansFamily());
  const [fontTick, setFontTick] = useState(0);
  const [box, setBox] = useState({ w: 600, h: 600 });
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

  const fit = Math.min(box.w / size.width, box.h / size.height);
  const scale = zoom ?? fit;
  const out = screenOnly ? screenPixels(size) : exportPixels(size);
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
    const ro = new ResizeObserver(() => setBox({ w: Math.max(200, el.clientWidth - 64), h: Math.max(200, el.clientHeight - 64) }));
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
  }, [selectedId, layers, fontTick]);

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
    setLayers((prev) => {
      const cur = prev.find((l) => l.id === id);
      // 정보 부품(같은 group)은 하나를 끌면 함께 움직인다
      const dx = cur?.group && patch.x !== undefined ? patch.x - cur.x : 0;
      const dy = cur?.group && patch.y !== undefined ? patch.y - cur.y : 0;
      return prev.map((l) => {
        if (l.id === id) return { ...l, ...patch } as Layer;
        if ((dx || dy) && l.group === cur?.group) return { ...l, x: l.x + dx, y: l.y + dy } as Layer;
        return l;
      });
    });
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

  /** 실제 인쇄 크기(dpi 반영)로 그려 파일로 내려받는다 (선택 상자가 사라진 다음 그림) */
  async function exportImage(format: "jpg" | "png", tag = "") {
    setSelectedId(null);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const stage = stageRef.current;
    if (!stage) return;
    const mime = format === "jpg" ? "image/jpeg" : "image/png";
    let blob = (await stage.toBlob({ pixelRatio: out.w / (size.width * scale), mimeType: mime, quality: 0.95 })) as Blob | null;
    if (!blob) return;
    // 무료 체험: 워터마크 + 미리보기 화질
    if (watermark) {
      blob = await addWatermark(blob, mime);
      tag += "-preview";
    }
    // 휴대폰은 공유 창(사진 저장·인스타·카톡), PC 는 파일 다운로드
    await saveImages([{ blob, name: `banner-${size.id}-${out.w}x${out.h}${tag}.${format}` }]);
  }

  /** 인쇄소에는 JPG, 투명 배경이 필요하면 PNG, 사진까지 선명하게는 인쇄용 고화질 */
  async function download(kind: "jpg" | "png" | "hq") {
    if (screenOnly && kind !== "png") return; // 화면용 PNG 만 받는 요금제
    setSaving(true);
    setDlMsg(null);
    try {
      if (kind !== "hq") return await exportImage(kind);
      // 1) 지금 모습을 저장해 사진 주소를 받고 2) 사진마다 2배로 키운 파일을 받아 3) 잠깐 바꿔 끼워 그린 뒤 되돌린다
      const saved = await saveNow();
      if (!saved) throw new Error("저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      const map = new Map<string, string>();
      for (const l of saved.layers) {
        if (l.kind !== "image" || !l.src) continue;
        // 누끼(투명 PNG)는 키우면 JPEG 이 돼 배경이 생기므로 그대로 둔다
        const m = l.src.match(/^\/api\/designs\/([^/]+)\/asset\/([a-f0-9]{16}\.(?:jpg|webp))$/);
        if (!m || map.has(l.src)) continue;
        const res = await fetch(`/api/designs/${m[1]}/upscale`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: m[2] }) });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; message?: string } | null;
        if (!res.ok || !data?.url) throw new Error(data?.message ?? "고화질로 만들지 못했어요.");
        map.set(l.src, data.url);
      }
      await Promise.all([...map.values()].map((u) => new Promise((r) => { const i = new window.Image(); i.onload = i.onerror = r; i.src = u; })));
      const before = layers;
      hist.current.skip = true;
      setLayers(saved.layers.map((l) => (l.kind === "image" && l.src && map.has(l.src) ? ({ ...l, src: map.get(l.src)! } as Layer) : l)));
      await new Promise((r) => setTimeout(r, 700));
      await exportImage("jpg", "-hq");
      hist.current.skip = true;
      setLayers(before);
    } catch (e) {
      setDlMsg(e instanceof Error ? e.message : "다운로드하지 못했어요.");
    } finally {
      setSaving(false);
    }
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
    <LayerNode key={l.id} layer={editing === l.id ? { ...l, opacity: 0 } : l} fontFamily={fontFamily} onSelect={() => setSelectedId(l.id)} onChange={(patch) => update(l.id, patch)} />
  ));
  const editLayer = layers.find((l) => l.id === editing && l.kind === "text") as TextLayer | undefined;

  // ── 고치기: 지우개 · 이것도 떼기 (원본 크기로 나눈 디자인의 배경 판 "plate" 에만) ──
  const plate = layers.find((l) => l.id === "plate" && l.kind === "image" && l.locked) as (Layer & { kind: "image"; src: string | null }) | undefined;
  const panels = plate ? [...PANELS, FIX_PANEL] : PANELS;
  const [fixTool, setFixTool] = useState<FixTool>(null);
  const [brush, setBrush] = useState(40);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [fixBusy, setFixBusy] = useState<{ kind: "erase" | "detach"; at: number } | null>(null);
  const [fixMsg, setFixMsg] = useState<string | null>(null);
  const [fixNow, setFixNow] = useState(() => Date.now());
  useEffect(() => {
    if (!fixBusy) return;
    const t = window.setInterval(() => setFixNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [fixBusy]);
  const tool: FixTool = panel === "fix" && !fixBusy ? fixTool : null;

  async function plateData(): Promise<string | null> {
    if (!plate?.src) return null;
    return blobToDataUrl(await (await fetch(plate.src)).blob());
  }

  async function eraseNow() {
    if (!plate || fixBusy || !strokes.length) return;
    setFixBusy({ kind: "erase", at: Date.now() });
    setFixNow(Date.now());
    setFixMsg(null);
    try {
      const image = await plateData();
      if (!image) return;
      const res = await fetch("/api/auto/erase", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image, mask: strokesToMask(strokes, size.width, size.height) }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; message?: string } | null;
      if (!res.ok || !data?.ok || !data.image) return setFixMsg(data?.message ?? "지우지 못했어요.");
      flushHistory();
      update("plate", { src: data.image } as Partial<Layer>);
      setStrokes([]);
    } catch {
      setFixMsg("연결이 끊겼어요.");
    } finally {
      setFixBusy(null);
    }
  }

  async function detachNow(x: number, y: number) {
    if (!plate || fixBusy) return;
    setFixBusy({ kind: "detach", at: Date.now() });
    setFixNow(Date.now());
    setFixMsg(null);
    try {
      const image = await plateData();
      if (!image) return;
      const res = await fetch("/api/auto/detach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image, x: Math.round(x), y: Math.round(y) }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; plate?: string; layer?: { image: string; x: number; y: number; w: number; h: number }; message?: string } | null;
      if (!res.ok || !data?.ok || !data.plate || !data.layer) return setFixMsg(data?.message ?? "떼지 못했어요.");
      const { layer, plate: nextPlate } = data;
      flushHistory();
      const id = `obj-d${Date.now()}`;
      // 새 레이어는 배경 바로 위 (다른 물건·글자 아래), 배경 판은 뗀 자리를 메운 것으로
      setLayers((prev) => {
        const i = prev.findIndex((l) => l.id === "plate");
        const next = prev.map((l) => (l.id === "plate" ? ({ ...l, src: nextPlate } as Layer) : l));
        next.splice(i + 1, 0, { id, kind: "image", src: layer.image, x: layer.x, y: layer.y, width: layer.w, height: layer.h } as Layer);
        return next;
      });
      setFixTool(null);
      setSelectedId(id);
    } catch {
      setFixMsg("연결이 끊겼어요.");
    } finally {
      setFixBusy(null);
    }
  }

  function addTextPreset(p: Partial<TextLayer>) {
    flushHistory();
    const id = `text-${Date.now()}`;
    const fs = Math.round((p.fontSize ?? 64) * (Math.min(size.width, size.height) / 1080));
    setLayers((prev) => [
      ...prev,
      { id, kind: "text", text: "", x: Math.round(size.width * 0.1), y: Math.round(size.height / 2 - fs), width: Math.round(size.width * 0.8), fontSize: fs, fontWeight: "700", fill: "#191f28", align: "center", ...p } as TextLayer,
    ]);
    setSelectedId(id);
    // 넣자마자 바로 글을 쓸 수 있게
    setEditing(id);
  }

  // 내 디자인에서 열기 (/banner?d=…)
  useEffect(() => {
    if (draft || !initialDesignId) return;
    let alive = true;
    void loadDesign(initialDesignId).then((d) => {
      if (!alive || !d) return;
      // 원본 크기 판(px-가로x세로, 손님 화면 "수정")도 그 크기 그대로 연다
      const s = sizeById(d.sizeId) ?? DEFAULT_SIZE;
      hist.current.skip = true;
      lastSaved.current = JSON.stringify([s.id, d.background, d.layers]);
      setTemplate(null);
      setSize(s);
      setBackground(d.background);
      setLayers(d.layers);
      setTitle(d.title || "디자인");
      setPanel(null);
      setSaveState("saved");
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 지금 모습을 내 디자인에 저장한다 (사진은 서버 주소로 바뀐 레이어를 돌려줌). 바뀐 게 없으면 저장 없이 돌려준다 */
  async function saveNow(): Promise<{ id: string; layers: Layer[] } | null> {
    {
      const ls = layers.map((l) => (l.kind === "image" && l.src && uploaded.current.has(l.src) ? ({ ...l, src: uploaded.current.get(l.src)! } as Layer) : l));
      const sig = JSON.stringify([size.id, background, ls, title]);
      if (sig === lastSaved.current && designIdRef.current) return { id: designIdRef.current, layers: ls };
      setSaveState("saving");
      const stage = stageRef.current;
      const tr = trRef.current;
      const keep = tr?.nodes() ?? [];
      tr?.nodes([]);
      let thumb: string | undefined;
      try {
        thumb = stage?.toDataURL({ mimeType: "image/jpeg", quality: 0.8, pixelRatio: Math.min(2, 360 / Math.max(1, stage.width())) });
      } catch {
        thumb = undefined;
      } finally {
        tr?.nodes(keep);
      }
      const r = await saveDesign(designIdRef.current, { title: title.slice(0, 60), sizeId: size.id, style: "", mode: "editor", background, layers: ls, thumb });
      if (!r) {
        setSaveState("error");
        return null;
      }
      designIdRef.current = r.id;
      r.layers.forEach((l, i) => {
        const before = ls[i];
        if (before?.kind === "image" && before.src?.startsWith("data:") && l.kind === "image" && l.src) uploaded.current.set(before.src, l.src);
      });
      lastSaved.current = JSON.stringify([size.id, background, r.layers, title]);
      setSaveState("saved");
      return { id: r.id, layers: r.layers };
    }
  }

  // 내 디자인 자동 저장: 처음 고친 뒤부터, 2초 동안 더 고치지 않으면 저장
  useEffect(() => {
    if (!designIdRef.current && !canUndo.undo) return; // 아직 아무것도 안 고친 새 템플릿은 저장하지 않는다
    if (saving) return; // 고화질 내려받는 동안 잠깐 바꿔 끼운 사진은 저장하지 않는다
    const t = window.setTimeout(() => void saveNow(), 2000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, background, size, title, canUndo.undo, saving]);

  // 글자에 쓴 글꼴(명조·둥근 등)을 미리 받아 둔다
  const textKey = layers.map((l) => (l.kind === "text" ? `${l.font}${l.fontWeight}${l.text}` : "")).join("");
  useEffect(() => {
    let alive = true;
    Promise.all(layers.flatMap((l) => (l.kind === "text" && l.font && l.font !== "sans" ? [loadFontFor(l.font, l.fontWeight, l.text, Boolean(l.italic))] : []))).then(() => alive && setFontTick((t) => t + 1));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textKey]);

  const bgColor = bgLayer && "fill" in bgLayer ? solidOf(bgLayer.fill as never) : background;
  const saveText = saveState === "saving" ? "저장 중…" : saveState === "saved" ? "내 디자인에 저장됨" : saveState === "error" ? "저장하지 못했어요" : "";

  return (
    <div className="flex h-dvh flex-col bg-white text-ink">
      {/* 위쪽 바 */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line-soft px-3">
        <Link href={HOME_HREF} className="press inline-flex h-10 items-center rounded-btn px-2 font-display text-base font-bold" aria-label="PROMO 첫 화면">
          <Logo />
        </Link>
        <Link href="/create" className="press inline-flex h-10 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle" title="홍보물 만들기">
          ←
        </Link>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 60))}
          aria-label="디자인 이름"
          className="h-10 w-40 min-w-0 rounded-btn border border-transparent bg-transparent px-2 text-sm font-medium outline-none hover:border-line focus:border-ink sm:w-60"
        />
        <span className={`hidden text-xs sm:inline ${saveState === "error" ? "text-danger" : "text-muted"}`}>{saveText}</span>
        <div className="ml-2 flex items-center">
          <IconButton label="되돌리기 (Ctrl+Z)" onClick={undo} disabled={!canUndo.undo}>
            ↶
          </IconButton>
          <IconButton label="다시하기 (Ctrl+Shift+Z)" onClick={redo} disabled={!canUndo.redo}>
            ↷
          </IconButton>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/designs" className="hidden h-10 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle sm:inline-flex">
            내 디자인
          </Link>
          {dlMsg && <span className="hidden text-xs text-danger md:inline">{dlMsg}</span>}
          {saveRetry}
          <DownloadMenu
            saving={saving}
            print={Boolean(size.mm)}
            hq={hq}
            screenOnly={screenOnly}
            info={screenOnly ? `화면용 · ${out.w}×${out.h}px` : size.mm ? `${size.mm.w}×${size.mm.h}mm · ${out.w}×${out.h}px (${out.dpi}dpi)` : `${out.w}×${out.h}px`}
            onPick={(k) => void download(k)}
          />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* 왼쪽 아이콘 메뉴 */}
        <nav className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-line-soft py-3" aria-label="편집 메뉴">
          {panels.map((pn) => (
            <button
              key={pn.id}
              type="button"
              onClick={() => setPanel((cur) => (cur === pn.id ? null : pn.id))}
              aria-pressed={panel === pn.id}
              className={`press flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-btn text-[11px] ${panel === pn.id ? "bg-brand-50 font-medium text-brand-700" : "text-body hover:bg-subtle"}`}
            >
              {pn.icon}
              {pn.label}
            </button>
          ))}
        </nav>

        {/* 펼침 패널 */}
        {panel && (
          <aside className="w-72 shrink-0 overflow-y-auto border-r border-line-soft p-4">
            {panel === "template" && (
              <div className="grid grid-cols-2 gap-2">
                {BANNER_TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => applyTemplate(t, size)}
                    className={`press rounded-btn border p-2 text-sm ${t.id === template?.id ? "border-brand-500 ring-2 ring-brand-500/20" : "border-line-soft hover:border-line"}`}
                  >
                    <TemplateThumb key={fontTick} template={t} size={size} fontFamily={fontFamily} />
                    {t.name}
                  </button>
                ))}
              </div>
            )}
            {panel === "text" && (
              <div className="space-y-2">
                {TEXT_PRESETS.map((tp, i) => (
                  <button
                    key={tp.label}
                    onClick={() => addTextPreset(tp.layer)}
                    className={`press w-full rounded-btn border border-line-soft px-4 py-3 text-left hover:border-line ${i === 0 ? "text-xl font-bold" : i === 1 ? "text-base font-medium" : "text-sm"}`}
                  >
                    {tp.label}
                  </button>
                ))}
              </div>
            )}
            {panel === "photo" && (
              <div className="space-y-3">
                <button onClick={() => fileRef.current?.click()} className="press w-full rounded-btn bg-brand-700 py-3 text-sm font-medium text-white hover:bg-brand-800">
                  사진 올리기
                </button>
                <div className="grid grid-cols-2 gap-2">
                  {[...new Set(layers.flatMap((l) => (l.kind === "image" && l.src ? [l.src] : [])))].map((src) => (
                    <button
                      key={src.slice(-40)}
                      onClick={() => {
                        const target = layers.find((l) => l.id === selectedId && l.kind === "image");
                        if (target) update(target.id, { src } as Partial<Layer>);
                        else {
                          flushHistory();
                          const id = `photo-${Date.now()}`;
                          setLayers((prev) => [...prev, { id, kind: "image", src, x: Math.round(size.width * 0.2), y: Math.round(size.height * 0.2), width: Math.round(size.width * 0.6), height: Math.round(size.width * 0.6) }]);
                          setSelectedId(id);
                        }
                      }}
                      className="press aspect-square overflow-hidden rounded-btn border border-line-soft hover:border-line"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {panel === "background" && (
              <div className="space-y-3">
                <ColorRow value={bgColor} onChange={setBg} />
              </div>
            )}
            {panel === "fix" && plate && (
              <div className="space-y-6">
                <section className="space-y-3">
                  <h3 className="text-sm font-bold">지우개</h3>
                  <button type="button" onClick={() => setFixTool((t) => (t === "brush" ? null : "brush"))} aria-pressed={fixTool === "brush"} className={`press w-full rounded-btn border px-3 py-2.5 text-sm ${fixTool === "brush" ? "border-ink bg-ink text-white" : "border-line hover:bg-subtle"}`}>
                    {fixTool === "brush" ? "칠하는 중" : "지울 곳 칠하기"}
                  </button>
                  <label className="flex items-center gap-3 text-sm text-body">
                    붓 크기
                    <input type="range" min={8} max={Math.round(Math.max(size.width, size.height) * 0.08)} value={brush} onChange={(e) => setBrush(Number(e.target.value))} className="min-w-0 flex-1" />
                  </label>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setStrokes([])} disabled={!strokes.length || Boolean(fixBusy)} className="press h-10 flex-1 rounded-btn border border-line text-sm disabled:text-faint">
                      칠한 것 지우기
                    </button>
                    <button type="button" onClick={() => void eraseNow()} disabled={!strokes.length || Boolean(fixBusy)} className="press h-10 flex-1 rounded-btn bg-brand-700 text-sm font-medium text-white disabled:bg-brand-300">
                      {fixBusy?.kind === "erase" ? `지우는 중 · ${elapsedLabel(fixNow - fixBusy.at)}` : `지우기 ${fmtCredits(CREDIT_COST.erase)}`}
                    </button>
                  </div>
                </section>
                <section className="space-y-3 border-t border-line-soft pt-5">
                  <h3 className="text-sm font-bold">이것도 떼기</h3>
                  <button type="button" onClick={() => setFixTool((t) => (t === "pick" ? null : "pick"))} disabled={Boolean(fixBusy)} aria-pressed={fixTool === "pick"} className={`press w-full rounded-btn border px-3 py-2.5 text-sm ${fixTool === "pick" ? "border-ink bg-ink text-white" : "border-line hover:bg-subtle"}`}>
                    {fixBusy?.kind === "detach" ? `떼는 중 · ${elapsedLabel(fixNow - fixBusy.at)}` : fixTool === "pick" ? "뗄 물건을 누르세요" : `물건 고르기 ${fmtCredits(CREDIT_COST.detach)}`}
                  </button>
                </section>
                {fixMsg && (
                  <p className="text-sm text-danger" role="alert">
                    {fixMsg}
                  </p>
                )}
              </div>
            )}
            {panel === "size" && (
              <div className="space-y-4">
                {(["print", "online"] as const).map((g) => (
                  <div key={g}>
                    <p className="mb-1.5 text-xs text-muted">{g === "print" ? "인쇄용" : "온라인용"}</p>
                    <div className="space-y-1.5">
                      {BANNER_SIZES.filter((sz) => sz.group === g).map((sz) => (
                        <button
                          key={sz.id}
                          onClick={() => (template ? applyTemplate(template, sz) : resizeDraft(sz))}
                          className={`press w-full rounded-btn border px-3 py-2 text-left text-sm ${sz.id === size.id ? "border-brand-500 bg-brand-50 font-bold" : "border-line-soft hover:border-line"}`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}

        {/* 가운데: 선택 도구 줄 + 캔버스 */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-12 shrink-0 items-center gap-1 overflow-x-auto border-b border-line-soft px-3">
            {selected?.kind === "text" && (
              <>
                <button onClick={() => setEditing(selected.id)} className="press h-9 rounded-btn border border-line px-3 text-sm hover:bg-subtle">
                  글 고치기
                </button>
                <select
                  value={selected.font ?? "sans"}
                  onChange={(e) => update(selected.id, { font: e.target.value as TextLayer["font"] } as Partial<Layer>)}
                  aria-label="글꼴"
                  className="h-9 rounded-btn border border-line bg-white px-2 text-sm"
                >
                  {(["sans", "gothic", "suit", "wanted", "heavy", "bubble", "display", "serif", "round", "latin"] as const).map((f) => (
                    <option key={f} value={f}>
                      {FONT_LABELS[f]}
                    </option>
                  ))}
                </select>
                <div className="flex items-center rounded-btn border border-line">
                  <IconButton label="글자 작게" onClick={() => update(selected.id, { fontSize: Math.max(8, Math.round(selected.fontSize * 0.9)) } as Partial<Layer>)}>
                    −
                  </IconButton>
                  <input
                    value={Math.round(selected.fontSize)}
                    onChange={(e) => Number(e.target.value) > 0 && update(selected.id, { fontSize: Math.min(2000, Number(e.target.value)) } as Partial<Layer>)}
                    inputMode="numeric"
                    aria-label="글자 크기"
                    className="h-9 w-12 bg-transparent text-center text-sm tabular-nums outline-none"
                  />
                  <IconButton label="글자 크게" onClick={() => update(selected.id, { fontSize: Math.round(selected.fontSize * 1.1) } as Partial<Layer>)}>
                    +
                  </IconButton>
                </div>
                <IconButton label="굵게" active={Number(selected.fontWeight) >= 700} onClick={() => update(selected.id, { fontWeight: Number(selected.fontWeight) >= 700 ? "400" : "700" } as Partial<Layer>)}>
                  <b>B</b>
                </IconButton>
                <ColorDot value={selected.fill} onChange={(fill) => update(selected.id, { fill } as Partial<Layer>)} label="글자색" />
                <Sep />
                {/* 글자 효과: 테두리 · 그라데이션 · 빛 번짐 · 그림자 (누르면 켜고 다시 누르면 끔) */}
                <IconButton label="테두리" active={Boolean(selected.stroke)} onClick={() => update(selected.id, (selected.stroke ? { stroke: undefined, strokeWidth: undefined } : { stroke: isDark(selected.fill) ? "#ffffff" : "#111111", strokeWidth: Math.max(2, Math.round(selected.fontSize * 0.06)) }) as Partial<Layer>)}>
                  <span className="text-sm font-bold [-webkit-text-stroke:1px_currentColor] [color:transparent]">A</span>
                </IconButton>
                <IconButton label="그라데이션" active={Boolean(selected.gradient)} onClick={() => update(selected.id, { gradient: selected.gradient ? undefined : { from: selected.fill, to: GRADIENT_TO } } as Partial<Layer>)}>
                  <span className="bg-gradient-to-b from-ink to-brand-500 bg-clip-text text-sm font-bold text-transparent">A</span>
                </IconButton>
                {selected.gradient && <ColorDot value={selected.gradient.to} onChange={(to) => update(selected.id, { gradient: { ...selected.gradient!, to } } as Partial<Layer>)} label="그라데이션 끝 색" />}
                <IconButton label="빛 번짐" active={Boolean(selected.shadow && !selected.shadow.y && selected.shadow.blur > selected.fontSize * 0.2)} onClick={() => update(selected.id, { shadow: selected.shadow && !selected.shadow.y ? undefined : { color: selected.gradient?.to ?? selected.fill, blur: Math.round(selected.fontSize * 0.35) } } as Partial<Layer>)}>
                  <span className="text-sm font-bold [text-shadow:0_0_6px_currentColor]">A</span>
                </IconButton>
                <IconButton label="그림자" active={Boolean(selected.shadow?.y)} onClick={() => update(selected.id, { shadow: selected.shadow?.y ? undefined : { color: "rgba(0,0,0,0.35)", blur: Math.round(selected.fontSize * 0.08), y: Math.round(selected.fontSize * 0.04) } } as Partial<Layer>)}>
                  <span className="text-sm font-bold [text-shadow:1px_2px_0_rgba(0,0,0,.35)]">A</span>
                </IconButton>
                <Sep />
                {(["left", "center", "right"] as const).map((a) => (
                  <IconButton key={a} label={a === "left" ? "왼쪽 정렬" : a === "center" ? "가운데 정렬" : "오른쪽 정렬"} active={selected.align === a} onClick={() => update(selected.id, { align: a } as Partial<Layer>)}>
                    {a === "left" ? "⇤" : a === "center" ? "≡" : "⇥"}
                  </IconButton>
                ))}
              </>
            )}
            {(selected?.kind === "rect" || selected?.kind === "ellipse" || selected?.kind === "path") && (
              <>
                <ColorDot value={solidOf(selected.fill)} onChange={(fill) => update(selected.id, { fill } as Partial<Layer>)} label="색" />
                <OpacityInline value={selected.opacity ?? 1} onChange={(opacity) => update(selected.id, { opacity })} />
              </>
            )}
            {selected?.kind === "image" && (
              <>
                <button onClick={() => fileRef.current?.click()} className="press h-9 rounded-btn border border-line px-3 text-sm hover:bg-subtle">
                  {selected.src ? "사진 바꾸기" : "사진 넣기"}
                </button>
                {selected.savedFrame ? (
                  <button onClick={() => restoreFrame(selected)} className="press h-9 rounded-btn border border-line px-3 text-sm hover:bg-subtle">
                    원래 틀로
                  </button>
                ) : (
                  <>
                    <button onClick={() => fillBackground(selected)} className="press h-9 rounded-btn border border-line px-3 text-sm hover:bg-subtle">
                      배경으로
                    </button>
                    {FRAME_SHAPES.map((f) => (
                      <button key={f.id} onClick={() => setFrameShape(selected, f.id)} className="press h-9 rounded-btn px-2.5 text-sm hover:bg-subtle">
                        {f.label}
                      </button>
                    ))}
                  </>
                )}
                {selected.src && <ZoomInline value={selected.zoom ?? 1} onChange={(z) => update(selected.id, { zoom: z } as Partial<Layer>)} />}
              </>
            )}
            {selected && (
              <div className="ml-auto flex items-center">
                <IconButton label="맨 앞으로" onClick={() => arrange("front")}>
                  ⤒
                </IconButton>
                <IconButton label="맨 뒤로" onClick={() => arrange("back")}>
                  ⤓
                </IconButton>
                <IconButton label="복제 (Ctrl+D)" onClick={duplicate}>
                  ⧉
                </IconButton>
                <IconButton label="지우기 (Delete)" onClick={removeSelected}>
                  ✕
                </IconButton>
              </div>
            )}
          </div>

          <div
            ref={wrapRef}
            className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#eef0f3] p-8"
            onMouseDown={(e) => e.target === e.currentTarget && setSelectedId(null)}
          >
            <div className="relative shadow-xl">
              <Stage
                ref={stageRef}
                width={size.width * scale}
                height={size.height * scale}
                scaleX={scale}
                scaleY={scale}
                onMouseDown={(e) => e.target === e.target.getStage() && setSelectedId(null)}
                onTouchStart={(e) => e.target === e.target.getStage() && setSelectedId(null)}
                onDblClick={(e) => {
                  const l = layers.find((x) => x.id === e.target.id());
                  if (l?.kind === "text") setEditing(l.id);
                }}
                onDblTap={(e) => {
                  const l = layers.find((x) => x.id === e.target.id());
                  if (l?.kind === "text") setEditing(l.id);
                }}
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
                    borderStroke="#c4501a"
                    anchorStroke="#c4501a"
                    anchorCornerRadius={4}
                  />
                </SharpLayer>
              </Stage>
              {watermark && <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: WATERMARK_BG }} />}
              <FixOverlay tool={tool} w={size.width} h={size.height} scale={scale} brush={brush} strokes={panel === "fix" ? strokes : []} onStrokes={setStrokes} onPick={(x, y) => void detachNow(x, y)} />
              {editLayer && (
                <InlineText
                  key={editLayer.id}
                  layer={editLayer}
                  k={scale}
                  fontFamily={fontFamilyOf(editLayer.font, fontFamily)}
                  onDone={(value) => {
                    setEditing(null);
                    if (value !== null && value !== editLayer.text) update(editLayer.id, { text: value } as Partial<Layer>);
                  }}
                />
              )}
            </div>
            {/* 확대·축소 */}
            <div className="absolute bottom-4 right-4 flex items-center gap-1 rounded-full border border-line bg-white px-2 py-1 text-sm shadow-sm">
              <IconButton label="축소" onClick={() => setZoom(Math.max(0.05, scale * 0.8))}>
                −
              </IconButton>
              <button type="button" onClick={() => setZoom(null)} className="press h-8 min-w-14 rounded-full px-2 tabular-nums hover:bg-subtle" title="화면에 맞추기">
                {Math.round((scale / fit) * 100)}%
              </button>
              <IconButton label="확대" onClick={() => setZoom(Math.min(fit * 4, scale * 1.25))}>
                +
              </IconButton>
            </div>
          </div>
        </main>
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && addPhoto(e.target.files[0])} />
    </div>
  );
}

function IconButton({ label, onClick, disabled, active, children }: { label: string; onClick: () => void; disabled?: boolean; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`press inline-flex h-9 min-w-9 items-center justify-center rounded-btn px-2 text-base disabled:opacity-30 ${active ? "bg-ink text-white" : "text-ink hover:bg-subtle"}`}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span className="mx-1 h-6 w-px shrink-0 bg-line-soft" />;
}

/** 색 동그라미 하나: 누르면 자주 쓰는 색 + 직접 고르기가 펼쳐진다 */
function ColorDot({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-label={label} title={label} className="press flex h-9 w-9 items-center justify-center rounded-btn hover:bg-subtle">
        <span className="h-6 w-6 rounded-full border border-black/15" style={{ background: value }} />
      </button>
      {open && (
        <div className="absolute left-0 top-11 z-30 w-60 rounded-card border border-line bg-white p-3 shadow-xl" onMouseLeave={() => setOpen(false)}>
          <ColorRow
            value={value}
            onChange={(v) => {
              onChange(v);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

function OpacityInline({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <label className="ml-2 flex items-center gap-2 text-sm text-muted">
      투명도
      <input type="range" min={10} max={100} value={Math.round(value * 100)} onChange={(e) => onChange(Number(e.target.value) / 100)} className="w-28" />
    </label>
  );
}

function ZoomInline({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <label className="ml-2 flex items-center gap-2 text-sm text-muted">
      확대
      <input type="range" min={100} max={300} value={Math.round(value * 100)} onChange={(e) => onChange(Number(e.target.value) / 100)} className="w-28" />
    </label>
  );
}

/** 내려받기 (인쇄용 JPG · 투명 PNG) */
function DownloadMenu({
  saving,
  print,
  hq,
  screenOnly,
  info,
  onPick,
}: {
  saving: boolean;
  print: boolean;
  hq: boolean;
  screenOnly: boolean;
  info: string;
  onPick: (f: "jpg" | "png" | "hq") => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} disabled={saving} className="press inline-flex h-10 items-center rounded-btn bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-60">
        {saving ? "만드는 중…" : "다운로드"}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-30 w-64 rounded-card border border-line bg-white p-2 shadow-xl" onMouseLeave={() => setOpen(false)}>
          <p className="px-2 py-1.5 text-xs text-muted">{info}</p>
          {(["jpg", "png"] as const).map((f) => (
            <button
              key={f}
              type="button"
              disabled={screenOnly && f === "jpg"}
              onClick={() => {
                setOpen(false);
                onPick(f);
              }}
              className="press flex w-full items-center justify-between rounded-btn px-2 py-2.5 text-left text-sm hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              {f === "jpg" ? (print ? "인쇄용 JPG" : "JPG") : screenOnly ? "화면용 PNG" : "PNG"}
              <span className="text-xs text-muted">{f === "jpg" ? (screenOnly ? perkLabel("printHq") : "인쇄소용") : "투명 배경"}</span>
            </button>
          ))}
          {print && (
            <button
              type="button"
              disabled={!hq}
              onClick={() => {
                setOpen(false);
                onPick("hq");
              }}
              className="press flex w-full items-center justify-between rounded-btn px-2 py-2.5 text-left text-sm hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              인쇄용 고화질 JPG
              <span className="text-xs text-muted">{hq ? `사진 2배 · 처음 ${fmtCredits(CREDIT_COST.upscale)}크레딧` : perkLabel("printHq")}</span>
            </button>
          )}
        </div>
      )}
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
