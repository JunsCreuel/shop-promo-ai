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
  pxSizeId,
  originLabel,
  screenPixels,
  fitDraft,
  layoutFor,
  marginRects,
  ratioGap,
  EDGE_PREFIX,
  SMALL_RATIO_GAP,
  type BannerSize,
  type BannerTemplate,
  type ImageLayer,
  type Layer,
  type TextLayer,
} from "./templates";
import { LayerNode, solidOf } from "./nodes";
import { elapsedLabel } from "../auto-banner/makeSteps";
import { clearDraft, peekDraft } from "./draft";
import { FONT_LABELS, canvasSansFamily, fontFamilyOf, loadCanvasSans, loadFontFor } from "./fonts";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HOME_HREF } from "@/config/site";
import { Logo } from "@/components/ui/Logo";
import { loadDesign, saveDesign } from "../auto-banner/designsClient";
import { PIECE_LINE_HEIGHT, fontForStyle, fontSizeFor, inkOf, isPieceStyle, replaceTexts, snapToDrawn, swapField, textWidthFor, weightFor, type PieceStyle } from "./pieceText";
import { fullJobFromDesign } from "../auto-banner/fullSave";
import { fullRenderBody } from "../auto-banner/fullBody";
import type { SplitSource } from "../auto-banner/splitEdit";
import { DRAFT_SIZES, type DraftAspect } from "@/components/admin/fullDraft";
import { WATERMARK_BG, addWatermark } from "./watermark";
import { InlineText } from "../auto-banner/LiveCanvas";
import { perkLabel } from "@/lib/credits/plans";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { blobFrom } from "@/lib/blobFrom";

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
type Panel = "template" | "text" | "photo" | "background" | "size" | "move";
/** 수정 모드 도구 이름 (P-025 2026-11-29 대표 말 그대로: "글자 수정 · 추가" · "사진 추가" · "크기 변경" · "위치 옮기기·지우기") */
const PANELS: { id: Panel; label: string; icon: React.ReactNode }[] = [
  { id: "template", label: "템플릿", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg> },
  { id: "text", label: "글자 수정 · 추가", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 6V4h14v2M12 4v16M9 20h6" /></svg> },
  { id: "photo", label: "사진", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg> },
  { id: "background", label: "배경", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5Z" fill="currentColor" /></svg> },
  { id: "size", label: "크기 변경", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" /></svg> },
  { id: "move", label: "위치 옮기기·지우기", icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3v18M3 12h18M12 3 9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" /></svg> },
];
/** 다시 그리기로 갈 수 있는 크기 → 그림 엔진 비율 (P-016: 1:1 · 16:9 · 9:16 처럼 판과 비율이 크게 다른 크기) */
// A 계열(1:√2)은 엔진에 그 비율이 없어 3:4 로 그리고 남는 얇은 곳은 이어 칠한다
const REDRAW_ASPECT: Readonly<Record<string, DraftAspect>> = { sns: "1:1", sns45: "4:5", web: "16:9", story: "9:16", a2: "3:4", a3: "3:4", a4: "3:4", pop: "3:4" };
const ASPECT_WH: Readonly<Record<DraftAspect, [number, number]>> = { "1:1": [1, 1], "4:5": [4, 5], "3:4": [3, 4], "16:9": [16, 9], "9:16": [9, 16] };

/** 판 가장자리 한 줄의 평균 색 (여백을 이어 칠할 색) */
async function edgeColor(src: string, side: "top" | "bottom" | "left" | "right"): Promise<string | null> {
  try {
    const bmp = await createImageBitmap(await blobFrom(src));
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const x = c.getContext("2d", { willReadFrequently: true });
    if (!x) return null;
    x.drawImage(bmp, 0, 0, 64, 64);
    const d = side === "top" ? x.getImageData(0, 0, 64, 2) : side === "bottom" ? x.getImageData(0, 62, 64, 2) : side === "left" ? x.getImageData(0, 0, 2, 64) : x.getImageData(62, 0, 2, 64);
    let r = 0, g = 0, b = 0;
    const n = d.data.length / 4;
    for (let i = 0; i < d.data.length; i += 4) {
      r += d.data[i];
      g += d.data[i + 1];
      b += d.data[i + 2];
    }
    const hex = (v: number) => Math.round(v / n).toString(16).padStart(2, "0");
    return `#${hex(r)}${hex(g)}${hex(b)}`;
  } catch {
    return null;
  }
}

/** 나눈 디자인의 크기 패널에서 뺄 크기 (주문서 목록에서 뺀 X배너·현수막) */
const SPLIT_HIDDEN_SIZES: ReadonlySet<string> = new Set(["xbanner", "banner3000", "banner5000"]);


function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(b);
  });
}

/** 그림을 정해진 크기(인쇄 픽셀)의 JPEG 로 (인쇄용 고화질 파일 크기를 예전과 같게, P-008) */
async function toSize(b: Blob, w: number, h: number): Promise<Blob> {
  const url = URL.createObjectURL(b);
  try {
    const img = new window.Image();
    img.src = url;
    await img.decode();
    if (img.naturalWidth === w && img.naturalHeight === h) return b;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d");
    if (!x) return b;
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, w, h);
    return (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.95))) ?? b;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const TEXT_PRESETS: { label: string; layer: Partial<TextLayer> }[] = [
  { label: "제목", layer: { text: "제목을 입력하세요", fontSize: 96, fontWeight: "800" } },
  { label: "작은 제목", layer: { text: "부제를 입력하세요", fontSize: 56, fontWeight: "500" } },
  { label: "본문", layer: { text: "본문을 입력하세요", fontSize: 36, fontWeight: "400" } },
];

/**
 * 나눈 디자인의 처음 크기 (P-018 B7): 나눌 때 남긴 meta.split.origin → 아직 원본 크기 판(px-…)이면 그 크기 → 판 비율(짧은 변 1080).
 * 판이 없으면(템플릿 디자인) null — 그 크기는 목록에 이미 있다
 */
function originOf(meta: unknown, s: BannerSize, layers: Layer[]): BannerSize | null {
  const o = (meta as { split?: { origin?: { w?: unknown; h?: unknown } } } | null | undefined)?.split?.origin;
  if (typeof o?.w === "number" && typeof o?.h === "number") return sizeById(pxSizeId(o.w, o.h));
  if (s.id.startsWith("px-")) return s;
  const p = layers.find((l): l is ImageLayer => l.id === "plate" && l.kind === "image" && Boolean(l.locked));
  if (!p || p.width <= 0 || p.height <= 0) return null;
  const k = 1080 / Math.min(p.width, p.height);
  return sizeById(pxSizeId(p.width * k, p.height * k));
}

/** hq: 인쇄용 고화질을 쓸 수 있는지 (유료 요금제·관리자). 못 쓰면 메뉴에 perkLabel("printHq") */
export default function BannerEditor({
  designId: initialDesignId = null,
  hq = false,
  watermark = false,
  screenOnly = false,
  unlimited = false,
  tool = null,
}: {
  designId?: string | null;
  /** 그 칸을 펼친 채로 연다 (P-016 구조 4 W5 ?tool=) */
  tool?: "text" | "photo" | "size" | "move" | null;
  /** 관리자 (세지 않음 → 버튼에 "사용"을 붙이지 않음, 2026-11-25 이용 횟수 표시) */
  unlimited?: boolean;
  hq?: boolean;
  watermark?: boolean;
  /** 화면용 PNG 만 (긴 변 2000px) — 2026-11-18 요금제부터는 이런 요금제가 없음 */
  screenOnly?: boolean;
}) {
  // 자동 제작에서 고른 시안이 있으면 그걸로 시작한다
  const router = useRouter();
  const [draft] = useState(() => peekDraft());
  // 내 디자인을 여는 중이면 템플릿 패널·템플릿 틀을 먼저 보이지 않는다 (2026-11-25 P-001 #23: 3~4초 동안 남의 피부 관리 틀이 보였음)
  const [panel, setPanel] = useState<Panel | null>(draft || initialDesignId ? null : "template");
  const [ready, setReady] = useState(() => Boolean(draft) || !initialDesignId);
  const [title, setTitle] = useState(draft?.title ?? "새 디자인");
  const [zoom, setZoom] = useState<number | null>(null); // null 이면 화면에 맞춤
  const designIdRef = useRef<string | null>(draft?.designId ?? initialDesignId);
  // 이 디자인의 종류 (P-016 구조 1: 저장할 때 덮어쓰지 않는다 — 예전엔 늘 "editor"로 바꿔 내 디자인에서 결과 화면 대신 수정 화면으로 열렸다). 새 빈 디자인만 "editor"
  const modeRef = useRef<string | null>(null);
  const uploaded = useRef(new Map<string, string>());
  const lastSaved = useRef("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(draft?.designId ? "saved" : "idle");
  const [dlMsg, setDlMsg] = useState<string | null>(null);
  const { save: saveImages, retry: saveRetry } = useSaveFiles();
  const [template, setTemplate] = useState<BannerTemplate | null>(draft ? null : BANNER_TEMPLATES[0]);
  const [size, setSize] = useState<BannerSize>(draft?.size ?? DEFAULT_SIZE);
  const [background, setBackground] = useState(draft?.background ?? BANNER_TEMPLATES[0].background);
  const [layers, setLayers] = useState<Layer[]>(() => draft?.layers ?? (initialDesignId ? [] : layoutFor(BANNER_TEMPLATES[0], DEFAULT_SIZE)));
  const [saving, setSaving] = useState(false);
  // 다음 인쇄용 고화질이 무료인 횟수 (0 이면 "1번 사용" — 디자인 하나에 처음 포함 3번마다 1번, 대표 승인 c3be324 · P-008)
  const [hqFree, setHqFree] = useState(0);
  // 처음 결과 디자인과 시안 번호 (수정 화면 "이 크기로 다시 그리기", P-016). 없으면(예전 수정 화면) 여백 칠만
  const [source, setSource] = useState<SplitSource | null>(null);
  // 나눈 조각 이름 (meta.split.labels) · 같은 디자인의 다른 시안 칸 (P-025)
  const [pieceNames, setPieceNames] = useState<Record<string, string>>({});
  // 조각 종류 (새 사본만) · 글 조각의 글 내용 · 글씨 모양 (P-025 ③ 그림 속 글자 고치기)
  const [pieceKinds, setPieceKinds] = useState<Record<string, string>>({});
  const [pieceTexts, setPieceTexts] = useState<Record<string, { text: string; style: PieceStyle | null }>>({});
  const [converting, setConverting] = useState<string | null>(null);
  const [textMsg, setTextMsg] = useState<string | null>(null);
  // 그 시안을 그린 글 (원본 meta.full.drawn[칸]) — 읽은 글을 맞출 기준
  const [drawnLines, setDrawnLines] = useState<string[]>([]);
  const [siblings, setSiblings] = useState<number[]>([]);
  // 나눈 디자인의 처음 크기 (크기 목록 맨 위 "처음 크기", P-018 B7 — 예전엔 돌아갈 길이 되돌리기뿐)
  const [origin, setOrigin] = useState<BannerSize | null>(null);
  // 이 시안 칸에서 이미 다시 그린 다른 크기 { 비율: 그림 주소 } — 같은 크기를 또 누르면 다시 그리지 않고 그 그림을 쓴다 (무료, 2026-11-28 팀장)
  const [sizeResults, setSizeResults] = useState<Record<string, string>>({});
  // "이 크기로 다시 그리기" 확인 한 번 (P-018 A1 — 예전엔 줄을 한 번 누르면 바로 1번이 들었다)
  const [confirmSize, setConfirmSize] = useState<BannerSize | null>(null);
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
  // 인쇄용 고화질 크기: 인쇄 크기는 그 dpi 그대로, 화면 크기는 2배 (P-018 A3 — 예전엔 인쇄 크기에서만 메뉴에 나왔다)
  const hqOut = size.mm ? out : { w: size.width * 2, h: size.height * 2, dpi: 0 };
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
    // 둘레 여백 (휴대폰 p-4, PC p-8) 만큼 빼고 맞춘다
    const ro = new ResizeObserver(() => {
      const pad = el.clientWidth < 700 ? 32 : 64;
      setBox({ w: Math.max(120, el.clientWidth - pad), h: Math.max(120, el.clientHeight - pad) });
    });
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

  /**
   * 자동 제작 시안은 템플릿이 없으므로 지금 배치를 새 크기에 맞춰 늘이고 줄인다.
   * 판 있는 디자인은 한 덩어리로 넣고, 남는 곳은 판 가장자리 색으로 이어 칠한다 (P-016 2026-11-28 대표 승인 "추천대로")
   */
  function resizeDraft(s: BannerSize) {
    placeWhole(fitDraft({ w: size.width, h: size.height, layers }, s), s);
  }

  /** 새 크기의 레이어를 놓고, 판이 있으면 남는 곳을 판 가장자리 색으로 이어 칠한다 (크기 바꾸기 · 이 크기로 다시 그리기가 같이 씀) */
  function placeWhole(next: Layer[], s: BannerSize) {
    flushHistory();
    setLayers(next);
    setSize(s);
    setSelectedId(null);
    const p = next.find((l) => l.id === "plate" && l.kind === "image" && l.locked) as ImageLayer | undefined;
    const rects = p?.src ? marginRects(p, s) : [];
    if (!p?.src || !rects.length) return;
    const src = p.src;
    void Promise.all(rects.map((r) => edgeColor(src, r.side))).then((colors) => {
      const edges = rects.flatMap((r, i) => (colors[i] ? [{ id: r.id, kind: "rect", x: r.x, y: r.y, width: r.width, height: r.height, fill: colors[i], locked: true } as Layer] : []));
      if (!edges.length) return;
      // 판 바로 아래(맨 뒤)에, 되돌리기 기록 없이 (크기 바꾸기와 한 걸음). 그사이 크기를 또 바꿨으면 그 판에는 붙이지 않는다
      setLayers((cur) => {
        if (!cur.some((l) => l.id === "plate" && l.kind === "image" && l.x === p.x && l.y === p.y && l.width === p.width)) return cur;
        hist.current.skip = true;
        return [...edges, ...cur.filter((l) => !l.id.startsWith(EDGE_PREFIX))];
      });
    });
  }

  /** 이 크기로 다시 그리기 (판과 비율이 크게 다른 크기): 처음 결과 디자인의 같은 글·기법으로 그 비율의 새 그림 한 장 → 새 판. 다시 만들기 1번, 실패하면 서버가 돌려준다 */
  const [redraw, setRedraw] = useState<{ id: string; at: number } | null>(null);
  const [redrawMsg, setRedrawMsg] = useState<string | null>(null);
  const [redrawNow, setRedrawNow] = useState(() => Date.now());
  useEffect(() => {
    if (!redraw) return;
    const t = window.setInterval(() => setRedrawNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [redraw]);
  /** 그 비율 그림 한 장을 새 판으로 (다시 그린 결과 · 이미 받은 다른 크기). A 계열은 3:4 라 얇은 여백을 이어 칠함 */
  function placePicture(src: string, aspect: DraftAspect, s: BannerSize) {
    const [aw, ah] = ASPECT_WH[aspect];
    const w = 1080 * aw;
    const h = 1080 * ah;
    placeWhole(fitDraft({ w, h, layers: [{ id: "plate", kind: "image", src, x: 0, y: 0, width: w, height: h, locked: true } as Layer] }, s), s);
  }

  /** 나눈 조각 중 그림 속 글자 (새 사본은 kinds 로, 예전 사본은 읽어 보기 전까지 모든 조각 — 읽어서 글자가 없으면 뺌) */
  function isTextPiece(l: Layer): boolean {
    if (l.kind !== "image" || !/^obj-\d+$/.test(l.id)) return false;
    if (Object.keys(pieceKinds).length) return pieceKinds[l.id] === "text" && pieceTexts[l.id]?.text !== "";
    return pieceTexts[l.id]?.text !== "";
  }

  /** 조각 그림의 글자색 · 굵기 (긴 변 200px 로 줄여 셈) */
  async function inkFromImage(src: string): Promise<{ color: string; density: number }> {
    const bmp = await createImageBitmap(await blobFrom(src));
    const k = Math.min(1, 200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * k));
    c.height = Math.max(1, Math.round(bmp.height * k));
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return inkOf(ctx.getImageData(0, 0, c.width, c.height).data);
  }

  /**
   * 그림 속 글자 → 고칠 수 있는 글자 층 (P-025 ③, 2026-11-29 팀장 결정): 그 조각 자리에 같은 글 · 가장 가까운 글꼴 · 색 · 크기로 넣고 조각은 뺀다.
   * 밑 바탕은 나누기 때 이미 지워져 있다. 비용 없음 (예전 사본은 처음 한 번 글을 읽어 남김)
   */
  async function toText(id: string) {
    const l = layers.find((x) => x.id === id);
    if (!l || l.kind !== "image" || !l.src || converting) return;
    setTextMsg(null);
    let info = pieceTexts[id];
    if (!info) {
      if (!designIdRef.current) return;
      setConverting(id);
      try {
        const res = await fetch(`/api/designs/${designIdRef.current}/piece-text`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ layer: id }) });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; text?: unknown; style?: unknown; message?: string } | null;
        if (!res.ok || !data?.ok) return setTextMsg(data?.message ?? "글자를 읽지 못했어요. 다시 눌러 주세요.");
        const got = { text: typeof data.text === "string" ? data.text : "", style: isPieceStyle(data.style) ? data.style : null };
        info = got;
        setPieceTexts((p) => ({ ...p, [id]: got }));
      } catch {
        return setTextMsg("연결이 끊겼습니다. 다시 시도해주세요");
      } finally {
        setConverting(null);
      }
    }
    if (!info.text) return setTextMsg("이 조각에서 글자를 찾지 못했어요.");
    // 읽은 글을 그 시안을 그린 글에 맞춘다 (운영 확인: "오뎅탕"을 "오뎀탕"으로 읽었다 — 사장님 글을 틀리게 넣지 않게)
    const text = snapToDrawn(info.text, drawnLines);
    const ink = await inkFromImage(l.src).catch(() => ({ color: "#191f28", density: 0.3 }));
    const fs = fontSizeFor(l.height, text.split("\n").length);
    const w = Math.max(Math.round(l.width), textWidthFor(text, fs));
    const tid = `text-${Date.now()}`;
    const t: TextLayer = { id: tid, kind: "text", text, x: Math.round(l.x + l.width / 2 - w / 2), y: Math.round(l.y), width: w, fontSize: fs, fontWeight: weightFor(ink.density), fill: ink.color, align: "center", font: fontForStyle(info.style ?? undefined), lineHeight: PIECE_LINE_HEIGHT, ...(l.rotation ? { rotation: l.rotation } : {}), from: { piece: id, text } };
    flushHistory();
    setLayers((prev) => prev.map((x) => (x.id === id ? t : x)));
    setSelectedId(tid);
    setEditing(tid);
  }

  /** 글을 바꾼 그림 속 글자 (원래 글씨 모양으로 다시 그릴 것) */
  const changedTexts = layers.flatMap((l) => (l.kind === "text" && l.from && l.text.trim() !== l.from.text.trim() ? [{ old: l.from.text, now: l.text }] : []));
  const trialPlan = watermark && !unlimited;

  /**
   * 원래 글씨 모양으로 다시 그리기 · 1번 사용 (P-025 ③ ①): 바꾼 글만 바꿔 그 시안 그림을 고쳐 그린다 (revise — 장면 · 글씨 모양 그대로, 그림은 서버가 원본에서 읽음).
   * 새 그림 한 장 = 새 판. 나눈 조각 · 바꾼 글자 층은 그림에 들어갔으니 빼고, 사장님이 더한 사진 · 글자만 위에 남긴다
   */
  async function redrawTexts() {
    if (!source || redraw || !changedTexts.length) return;
    setRedraw({ id: "__text", at: Date.now() });
    setRedrawNow(Date.now());
    setTextMsg(null);
    try {
      const d = await loadDesign(source.designId);
      const from = d ? fullJobFromDesign(d) : null;
      if (!from) return setTextMsg("처음 디자인을 찾지 못했어요.");
      const job = from.job;
      const look = job.looks[source.slot] ?? job.looks[0];
      const { body } = await fullRenderBody(job, { slot: source.slot, look, aspect: job.aspect, draft: job.draft, variant: source.slot });
      const before = job.drawn?.[source.slot] ?? (Array.isArray(body.texts) ? (body.texts as string[]) : []);
      const { texts, missed } = replaceTexts(before, changedTexts);
      if (!before.length || missed === changedTexts.length) return setTextMsg("바꾼 글을 원래 그림에서 찾지 못했어요.");
      // 가격 · 정가 · 가게 이름 칸도 바꾼 글로 (글자 검사가 예전 값을 찾지 않게)
      const swap = (v: unknown) => (typeof v === "string" ? swapField(v, changedTexts) : v);
      const res = await fetch("/api/auto/full", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, texts, price: swap(body.price), was: swap(body.was), shop: swap(body.shop), revise: { designId: source.designId, slot: source.slot, texts: before.slice(0, 18), aspect: job.aspect } }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; message?: string; reasons?: string[] } | null;
      if (!res.ok || !data?.ok || !data.image) return setTextMsg([data?.message ?? "다시 그리지 못했어요.", ...(Array.isArray(data?.reasons) ? data.reasons.slice(0, 2) : [])].join(" · "));
      const keep = layers.filter((l) => l.id !== "plate" && !l.id.startsWith(EDGE_PREFIX) && !/^obj-\d+$/.test(l.id) && !(l.kind === "text" && l.from));
      placePicture(data.image, job.aspect, size);
      setLayers((prev) => [...prev, ...keep]);
    } catch {
      setTextMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setRedraw(null);
    }
  }

  async function redrawAt(s: BannerSize) {
    const aspect = REDRAW_ASPECT[s.id];
    if (!source || !aspect || redraw) return;
    setRedraw({ id: s.id, at: Date.now() });
    setRedrawNow(Date.now());
    setRedrawMsg(null);
    try {
      const d = await loadDesign(source.designId);
      const from = d ? fullJobFromDesign(d) : null;
      if (!from) return setRedrawMsg("처음 디자인을 찾지 못했어요.");
      const job = from.job;
      const look = job.looks[source.slot] ?? job.looks[0];
      const { body } = await fullRenderBody(job, { slot: source.slot, look, aspect, draft: job.draft, variant: source.slot });
      // resize = 서버도 인쇄용 등급만 받는다 (P-018 A1).
      // revise = 그 시안의 지금 그림을 새 비율로 고쳐 그린다 — 장면·글꼴·배치가 바뀌지 않게 (P-018 C13, 그림은 서버가 원본 디자인에서 읽음)
      const texts = job.drawn?.[source.slot] ?? (Array.isArray(body.texts) ? (body.texts as string[]) : []);
      const revise = texts.length ? { designId: source.designId, slot: source.slot, texts: texts.slice(0, 18), aspect: job.aspect } : undefined;
      const res = await fetch("/api/auto/full", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, resize: true, ...(revise ? { revise } : {}) }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; image?: string; message?: string; reasons?: string[] } | null;
      // 글자 검사에서 떨어졌으면 까닭 종류도 (P-018 B10)
      if (!res.ok || !data?.ok || !data.image) return setRedrawMsg([data?.message ?? "다시 그리지 못했어요.", ...(Array.isArray(data?.reasons) ? data.reasons.slice(0, 2) : [])].join(" · "));
      // 새 그림 한 장 = 새 판 (서버가 원본 디자인의 "다른 크기"에도 남김)
      placePicture(data.image, aspect, s);
      setSizeResults((r) => ({ ...r, [aspect]: data.image as string }));
    } catch {
      setRedrawMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setRedraw(null);
    }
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

  /** "위치 옮기기·지우기" 목록의 지우기 (P-025) */
  function removeLayer(id: string) {
    flushHistory();
    setLayers((prev) => prev.filter((l) => l.id !== id));
    if (selectedId === id) setSelectedId(null);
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
      // 인쇄용 고화질 한 장 (P-008 2026-11-25 팀장 결정, 요금제팀 P-003 M12): 예전엔 사진(층)마다 키워 나누기 디자인은 처음에 700이 빠졌다.
      // 1) 지금 모습을 저장하고 2) 선택 상자 없이 디자인 원래 크기로 한 장 합쳐 3) 서버가 그 한 장만 키움 (디자인 하나에 한 번 차감) 4) 인쇄 크기로 저장
      const saved = await saveNow();
      if (!saved) throw new Error("저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      setSelectedId(null);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const stage = stageRef.current;
      if (!stage) return;
      const merged = (await stage.toBlob({ pixelRatio: 1 / scale, mimeType: "image/jpeg", quality: 0.95 })) as Blob | null;
      if (!merged) throw new Error("고화질로 만들지 못했어요.");
      const res = await fetch(`/api/designs/${saved.id}/upscale`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: await blobToDataUrl(merged) }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; message?: string; hqFreeLeft?: number } | null;
      if (!res.ok || !data?.url) throw new Error(data?.message ?? "고화질로 만들지 못했어요.");
      if (typeof data.hqFreeLeft === "number") setHqFree(data.hqFreeLeft);
      const file = await toSize(await blobFrom(data.url), hqOut.w, hqOut.h);
      await saveImages([{ blob: file, name: `banner-${size.id}-${hqOut.w}x${hqOut.h}-hq.jpg` }]);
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

  /** 누른 레이어 고르기. 나눈 디자인의 배경 판(잠김)은 고르지 않는다 (P-016 2026-11-28 대표: 물건 떼기 없앰) */
  function selectLayer(id: string) {
    if (id === "plate" && plate) {
      setSelectedId(null);
      return;
    }
    setSelectedId(id);
  }
  const canvas = layers.map((l) => (
    <LayerNode key={l.id} layer={editing === l.id ? { ...l, opacity: 0 } : l} fontFamily={fontFamily} onSelect={() => selectLayer(l.id)} onChange={(patch) => update(l.id, patch)} />
  ));
  const editLayer = layers.find((l) => l.id === editing && l.kind === "text") as TextLayer | undefined;

  // 원본 크기로 나눈 디자인의 배경 판 (수정 화면). 물건 떼기는 2026-11-28 대표 결정으로 손님 화면에서 뺌 (P-016, 서버 /api/auto/detach 는 관리자만)
  const plate = layers.find((l) => l.id === "plate" && l.kind === "image" && l.locked) as (Layer & { kind: "image"; src: string | null }) | undefined;
  // 나눈 디자인(그림 AI 로 그린 새 홍보물)에는 코드 템플릿을 보이지 않는다 — 고르면 그린 디자인이 코드 틀로 바뀜 (2026-11-25 팀장 결정, P-001 #25)
  // 판 있는 디자인의 수정 메뉴 = 글자 넣기 · 사진 더 넣기 · 크기 바꾸기 셋 (P-016 2026-11-28 대표 승인 "추천대로").
  // 템플릿은 그린 디자인을 코드 틀로 바꿔서(P-001 #25), 배경 색은 판에 가려 여백에서만 보여서 뺌
  // 크기를 바꿔 남는 곳을 칠한 레이어 (크기 칸의 "여백 색")
  const edgeLayers = layers.filter((l) => l.id.startsWith(EDGE_PREFIX));
  // 판 있는 디자인(새 홍보물 시안의 수정 모드) = 글자 수정 · 추가 · 사진 추가 · 크기 변경 · 위치 옮기기·지우기 (P-025). 템플릿 디자인은 예전 칸 그대로
  const panels = plate ? PANELS.filter((p) => p.id !== "template" && p.id !== "background").map((p) => (p.id === "photo" ? { ...p, label: "사진 추가" } : p)) : PANELS.filter((p) => p.id !== "move");
  // 옮기거나 지울 것: 맨 위에 있는 것부터 (판 · 여백 칠 · 잠긴 것은 빼고)
  const pieces = layers.filter((l) => l.id !== "plate" && !l.id.startsWith(EDGE_PREFIX) && !l.locked).reverse();
  const pieceName = (l: Layer) => pieceNames[l.id] ?? (l.kind === "text" ? l.text.split("\n")[0].trim() || "글자" : l.kind === "image" ? "사진" : "도형");
  // 버튼 꼬리 "· 1번 사용" (손님 화면 단위 = 이용 횟수, 관리자는 안 붙임)
  const usedTail = (what: string) => (unlimited ? "" : ` · ${what} 사용`);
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
      if (!alive) return;
      setReady(true);
      // 못 읽으면 예전처럼 첫 템플릿으로
      if (!d) return setLayers(layoutFor(BANNER_TEMPLATES[0], DEFAULT_SIZE));
      // 원본 크기 판(px-가로x세로, 손님 화면 "수정")도 그 크기 그대로 연다
      const s = sizeById(d.sizeId) ?? DEFAULT_SIZE;
      hist.current.skip = true;
      lastSaved.current = JSON.stringify([s.id, d.background, d.layers]);
      setTemplate(null);
      setSize(s);
      setBackground(d.background);
      setLayers(d.layers);
      setTitle(d.title || "디자인");
      modeRef.current = d.mode || "editor";
      setHqFree(d.hqFreeLeft ?? 0);
      const src = (d.meta as { source?: Partial<SplitSource> } | null | undefined)?.source;
      setSource(typeof src?.designId === "string" && Number.isInteger(src.slot) && (src.slot ?? -1) >= 0 ? { designId: src.designId, slot: src.slot as number } : null);
      setOrigin(originOf(d.meta, s, d.layers));
      // 나눈 조각 이름 ("큰 제목" · "가격" · "치킨 바구니") — "위치 옮기기·지우기" 목록에
      const names = (d.meta as { split?: { labels?: unknown } } | null | undefined)?.split?.labels;
      const sp = (d.meta as { split?: { kinds?: unknown; texts?: unknown; styles?: unknown } } | null | undefined)?.split;
      const strMap = (v: unknown) => (v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === "string")) as Record<string, string> : {});
      setPieceKinds(strMap(sp?.kinds));
      const styles = strMap(sp?.styles);
      setPieceTexts(Object.fromEntries(Object.entries(strMap(sp?.texts)).map(([k, t]) => [k, { text: t, style: isPieceStyle(styles[k]) ? styles[k] : null }])));
      if (names && typeof names === "object") setPieceNames(Object.fromEntries(Object.entries(names as Record<string, unknown>).flatMap(([k, v]) => (typeof v === "string" && v.trim() ? [[k, v.trim().slice(0, 20)]] : []))));
      // 시안 칸의 사본이면 처음 크기 = 원본 디자인의 그 칸 비율 (판을 다른 비율로 다시 그렸어도 틀리지 않게, 2026-11-28 팀장 점검)
      const sid = (d.meta as { source?: { designId?: unknown } } | null | undefined)?.source?.designId;
      if (typeof sid === "string")
        void loadDesign(sid).then((p) => {
          const pf = (p?.meta as { full?: { aspect?: unknown; sizes?: unknown; drawn?: unknown } } | null | undefined)?.full;
          // 그 시안을 그린 글 (그림 속 글자를 읽은 글을 맞출 기준, P-025)
          const drawnSlot = (d.meta as { source?: { slot?: unknown } } | null | undefined)?.source?.slot;
          const dl = Array.isArray(pf?.drawn) && typeof drawnSlot === "number" ? (pf.drawn as unknown[])[drawnSlot] : null;
          if (alive && Array.isArray(dl)) setDrawnLines(dl.filter((x): x is string => typeof x === "string").slice(0, 18));
          // 같은 디자인의 다른 시안 (편집기 위 "시안 1 · 시안 2", P-025)
          if (alive) setSiblings((p?.pages ?? []).flatMap((pg, i) => (typeof (pg.layers?.[0] as { src?: unknown } | undefined)?.src === "string" ? [i] : [])));
          const a = pf?.aspect;
          const px = typeof a === "string" && a in DRAFT_SIZES ? DRAFT_SIZES[a as DraftAspect] : null;
          if (alive && px) setOrigin(sizeById(pxSizeId(px.width, px.height)));
          const slot = (d.meta as { source?: { slot?: unknown } } | null | undefined)?.source?.slot;
          const got = Array.isArray(pf?.sizes) && typeof slot === "number" ? (pf.sizes as unknown[])[slot] : null;
          if (alive && got && typeof got === "object") setSizeResults(Object.fromEntries(Object.entries(got as Record<string, unknown>).filter(([, u]) => typeof u === "string" && u.startsWith(`/api/designs/${sid}/asset/`)) as [string, string][]));
        });
      setPanel(tool);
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
      // 만들기에서 "편집하기"로 넘어온 디자인은 처음 저장 전에 그 종류를 읽어 둔다
      if (!modeRef.current) modeRef.current = (designIdRef.current ? (await loadDesign(designIdRef.current))?.mode : null) || "editor";
      const r = await saveDesign(designIdRef.current, { title: title.slice(0, 60), sizeId: size.id, style: "", mode: modeRef.current, background, layers: ls, thumb });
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
    if (!ready) return; // 내 디자인을 다 읽기 전에는 저장하지 않는다 (빈 판으로 덮어쓰지 않게)
    if (!designIdRef.current && !canUndo.undo) return; // 아직 아무것도 안 고친 새 템플릿은 저장하지 않는다
    if (saving) return; // 고화질 내려받는 동안 잠깐 바꿔 끼운 사진은 저장하지 않는다
    const t = window.setTimeout(() => void saveNow(), 2000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers, background, size, title, canUndo.undo, saving, ready]);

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
  const zoomControls = (
    <>
      <IconButton label="축소" onClick={() => setZoom(Math.max(0.05, scale * 0.8))}>
        −
      </IconButton>
      <button type="button" onClick={() => setZoom(null)} className="press h-8 min-w-14 rounded-full px-2 tabular-nums hover:bg-subtle" title="화면에 맞추기">
        {Math.round((scale / fit) * 100)}%
      </button>
      <IconButton label="확대" onClick={() => setZoom(Math.min(fit * 4, scale * 1.25))}>
        +
      </IconButton>
    </>
  );
  // ← · [완료] = 디자인 화면(W2). 수정 사본은 원본 디자인으로 (P-025: 예전 ← 는 "무엇을 고칠까요?" — 이제 그 주소가 곧장 편집기로 와서 제자리를 돈다)
  const backId = source?.designId ?? designIdRef.current;
  const doneHref = backId ? `/designs/${backId}` : "/designs";
  const backHref = doneHref;
  // 시안 칸 비율 (처음 크기에서) — 이 비율 말고 다른 비율로 다시 그린 것만 "다른 크기"
  const slotAspect = origin ? (Object.keys(ASPECT_WH) as DraftAspect[]).find((a) => ratioGap(origin, { width: ASPECT_WH[a][0], height: ASPECT_WH[a][1] }) < 0.01) : undefined;
  const [finishing, setFinishing] = useState(false);
  /** next = 다 저장한 뒤 갈 곳 (없으면 디자인 화면). 다른 시안으로 갈 때도 고친 모습을 먼저 원본 칸에 남긴다 */
  async function finish(next?: string) {
    if (saveState === "saving" || saving || finishing) return;
    setFinishing(true);
    try {
      const r = await saveNow();
      if (!r && designIdRef.current) return;
      // 새 홍보물 시안의 사본이면 고친 모습을 원본 시안 칸에 (P-016 구조 4 · 2-2 안 A). 다른 크기로 바꿨으면 칸 비율과 달라 사본에만 둔다
      // 다른 크기 판(1:1 등)이면 원본 디자인의 그 칸 "다른 크기"를 고친 모습으로
      const otherAspect = source && plate ? (Object.keys(ASPECT_WH) as DraftAspect[]).find((a) => a !== slotAspect && ratioGap(size, { width: ASPECT_WH[a][0], height: ASPECT_WH[a][1] }) < 0.01 && ratioGap(plate, size) < 0.01) : undefined;
      if (source && plate && otherAspect && origin && ratioGap(size, origin) >= 0.01) {
        setSelectedId(null);
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const stage = stageRef.current;
        const blob = stage ? ((await stage.toBlob({ pixelRatio: 1 / scale, mimeType: "image/jpeg", quality: 0.92 })) as Blob | null) : null;
        if (blob) {
          const res = await fetch(`/api/designs/${source.designId}/edited`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ slot: source.slot, image: await blobToDataUrl(blob), aspect: otherAspect }) }).catch(() => null);
          if (!res?.ok) return setDlMsg("고친 모습을 저장하지 못했어요. 다시 눌러 주세요.");
        }
      } else if (source && plate && origin && ratioGap(size, origin) < 0.01) {
        setSelectedId(null);
        await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
        const stage = stageRef.current;
        const blob = stage ? ((await stage.toBlob({ pixelRatio: 1 / scale, mimeType: "image/jpeg", quality: 0.92 })) as Blob | null) : null;
        if (blob) {
          const res = await fetch(`/api/designs/${source.designId}/edited`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ slot: source.slot, image: await blobToDataUrl(blob) }) }).catch(() => null);
          if (!res?.ok) return setDlMsg("고친 모습을 저장하지 못했어요. 다시 눌러 주세요.");
        }
      }
      router.push(next ?? doneHref);
    } finally {
      setFinishing(false);
    }
  }
  /** 편집기 위 시안 칩: 고친 게 있으면 [완료]처럼 남기고 그 시안으로 (처음 여는 시안이면 그 화면에서 "수정 1번 사용"을 보고 누름) */
  function goSlot(k: number) {
    if (!source) return;
    const to = `/designs/${source.designId}/edit?slot=${k}`;
    if (canUndo.undo) return void finish(to);
    router.push(to);
  }
  const saveText = saveState === "saving" ? "저장 중…" : saveState === "saved" ? "내 디자인에 저장됨" : saveState === "error" ? "저장하지 못했어요" : "";

  return (
    <div className="flex h-dvh flex-col bg-white text-ink">
      {/* 위쪽 바 */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line-soft px-3">
        {/* 휴대폰은 로고를 빼고 자리를 다운로드·되돌리기에 (2026-11-25 P-001 #21: 다운로드 버튼이 44px 로 눌려 "운/로") */}
        <Link href={HOME_HREF} className="press hidden h-10 items-center rounded-btn px-2 font-display text-base font-bold sm:inline-flex" aria-label="PROMO 첫 화면">
          <Logo />
        </Link>
        {/* ← = 그 디자인의 디자인 화면 (P-018 B6 · P-016 구조 3: 예전엔 새로 만들기로 갔다). 수정 사본은 원본 디자인으로, 아직 저장 전이면 내 디자인 */}
        <Link href={backHref} className="press inline-flex h-10 shrink-0 items-center rounded-btn px-2 text-sm text-body hover:bg-subtle sm:px-3" title="디자인으로" aria-label="디자인으로">
          ←
        </Link>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 60))}
          aria-label="디자인 이름"
          className="hidden h-10 w-24 min-w-0 flex-1 rounded-btn border border-transparent bg-transparent px-2 text-sm font-semibold outline-none hover:border-line focus:border-ink sm:block sm:w-60 sm:flex-none"
        />
        {/* 휴대폰에도 저장 상태 (P-001 #22: PC 에만 "내 디자인에 저장됨"이 보였음) — 휴대폰은 짧게 */}
        <span className={`shrink-0 text-xs ${saveState === "error" ? "text-danger" : "text-muted"}`} role="status">
          <span className="sm:hidden">{saveState === "saved" ? "저장됨" : saveText}</span>
          <span className="hidden sm:inline">{saveText}</span>
        </span>
        {/* 되돌리기는 글자와 같이 (P-001 동작 이름 표: 화살표만 있었음) */}
        <div className="flex shrink-0 items-center sm:ml-2">
          <button type="button" onClick={undo} disabled={!canUndo.undo} title="되돌리기 (Ctrl+Z)" className="press inline-flex h-10 items-center gap-1 rounded-btn px-2 text-sm text-ink hover:bg-subtle disabled:text-faint">
            <span aria-hidden>↶</span>
            되돌리기
          </button>
          <button type="button" onClick={redo} disabled={!canUndo.redo} title="다시 하기 (Ctrl+Shift+Z)" aria-label="다시 하기" className="press inline-flex h-10 items-center gap-1 rounded-btn px-2 text-sm text-ink hover:bg-subtle disabled:text-faint">
            <span aria-hidden>↷</span>
            <span className="hidden sm:inline">다시 하기</span>
          </button>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Link href="/designs" className="hidden h-10 items-center rounded-btn px-3 text-sm text-body hover:bg-subtle sm:inline-flex">
            내 디자인
          </Link>
          {dlMsg && <span className="hidden text-xs text-danger md:inline">{dlMsg}</span>}
          {saveRetry}
          {(designIdRef.current || canUndo.undo) && (
            <button type="button" onClick={() => void finish()} disabled={saveState === "saving" || saving || finishing} className="press inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-btn border border-line px-3 text-sm font-semibold text-ink hover:bg-subtle disabled:text-muted">
              {finishing ? "저장 중…" : "완료"}
            </button>
          )}
          <DownloadMenu
            saving={saving}
            hq={hq}
            screenOnly={screenOnly}
            info={screenOnly ? "화면용" : size.mm ? `${size.mm.w}×${size.mm.h}mm · ${out.dpi}dpi` : ""}
            px={`${out.w}×${out.h}px`}
            hqPx={`${hqOut.w}×${hqOut.h}px`}
            useTail={unlimited ? "" : hqFree > 0 ? ` · 무료 ${hqFree}번 남음` : usedTail("1번")}
            onPick={(k) => void download(k)}
          />
        </div>
      </header>

      {/* 같은 디자인의 다른 시안 (P-025 "시안 고르기는 편집기 위에 작게") */}
      {source && siblings.length > 1 && (
        <div className="flex h-11 shrink-0 items-center gap-1.5 overflow-x-auto border-b border-line-soft px-3" role="group" aria-label="시안">
          {siblings.map((k, n) => (
            <button
              key={k}
              type="button"
              onClick={() => goSlot(k)}
              disabled={k === source.slot || finishing}
              aria-pressed={k === source.slot}
              className={`press h-8 shrink-0 whitespace-nowrap rounded-full border px-3 text-sm ${k === source.slot ? "border-brand-500 bg-brand-50 font-semibold text-ink" : "border-line text-body hover:border-ink"}`}
            >
              {`시안 ${n + 1}`}
            </button>
          ))}
        </div>
      )}
      {/* 휴대폰 (P-018 B8 · P-016 W5): 옆 아이콘 줄·펼친 칸(64 + 288px)이 그림을 다 가렸다 → 그림 · 도구 칸(아래 판) · 도구 줄을 위에서 아래로 */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* 왼쪽 아이콘 메뉴 (PC) */}
        <nav className="hidden w-16 shrink-0 flex-col items-center gap-1 border-r border-line-soft py-3 md:flex" aria-label="편집 메뉴">
          {panels.map((pn) => (
            <button
              key={pn.id}
              type="button"
              onClick={() => setPanel((cur) => (cur === pn.id ? null : pn.id))}
              aria-pressed={panel === pn.id}
              className={`press flex h-14 w-14 flex-col items-center justify-center gap-0.5 break-keep rounded-btn text-center text-[11px] leading-tight ${panel === pn.id ? "bg-brand-50 font-semibold text-brand-700" : "text-body hover:bg-subtle"}`}
            >
              {pn.icon}
              {pn.label}
            </button>
          ))}
        </nav>

        {/* 펼침 패널: PC 는 왼쪽 칸, 휴대폰은 그림 아래 판 */}
        {panel && (
          <aside className="order-2 max-h-[40dvh] shrink-0 overflow-y-auto border-t border-line-soft p-4 md:order-none md:max-h-none md:w-72 md:border-r md:border-t-0">
            <div className="mb-3 flex items-center justify-between md:hidden">
              <p className="text-sm font-semibold text-ink">{panels.find((pn) => pn.id === panel)?.label}</p>
              <button type="button" onClick={() => setPanel(null)} className="press h-9 rounded-btn px-2 text-sm text-body hover:bg-subtle">
                닫기
              </button>
            </div>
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
                {/* 그림 속 글자 (P-025 ③): 누르면 그 자리에서 고칠 수 있는 글자로, 바꾼 글은 원래 글씨 모양으로 다시 그릴 수도 */}
                {(pieces.some(isTextPiece) || layers.some((l) => l.kind === "text" && l.from)) && (
                  <div className="space-y-1.5 pb-2">
                    <p className="text-xs text-muted">그림 속 글자</p>
                    <ul className="space-y-1.5">
                      {[...layers]
                        .reverse()
                        .filter((l) => isTextPiece(l) || (l.kind === "text" && l.from))
                        .map((l) => (
                          <li key={l.id} className={`flex items-center gap-2 rounded-btn border px-2 ${selectedId === l.id ? "border-brand-500 bg-brand-50" : "border-line-soft"}`}>
                            <button type="button" onClick={() => setSelectedId(l.id)} aria-pressed={selectedId === l.id} className="press flex min-h-12 min-w-0 flex-1 items-center gap-3 py-1 text-left">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-btn bg-subtle">
                                {l.kind === "image" && l.src ? (
                                  // eslint-disable-next-line @next/next/no-img-element -- 이 디자인 조각
                                  <img src={l.src} alt="" className="max-h-full max-w-full object-contain" />
                                ) : (
                                  <span className="text-sm font-bold text-ink" aria-hidden>
                                    가
                                  </span>
                                )}
                              </span>
                              <span className="truncate text-sm text-ink">{l.kind === "text" ? l.text.split("\n")[0] || pieceName(l) : pieceName(l)}</span>
                            </button>
                            {l.kind === "image" ? (
                              <button type="button" onClick={() => void toText(l.id)} disabled={converting !== null} aria-label={`${pieceName(l)} 글자 수정`} className="press h-10 shrink-0 rounded-btn px-3 text-sm font-semibold text-ink hover:bg-subtle disabled:text-muted">
                                {converting === l.id ? "읽는 중…" : "글자 수정"}
                              </button>
                            ) : (
                              <button type="button" onClick={() => { setSelectedId(l.id); setEditing(l.id); }} aria-label={`${pieceName(l)} 글 고치기`} className="press h-10 shrink-0 rounded-btn px-3 text-sm text-ink hover:bg-subtle">
                                글 고치기
                              </button>
                            )}
                          </li>
                        ))}
                    </ul>
                    {source && changedTexts.length > 0 && <RetextButton busy={redraw?.id === "__text" ? redrawNow - redraw.at : null} locked={trialPlan} tail={usedTail("1번")} disabled={Boolean(redraw)} onClick={() => void redrawTexts()} wide />}
                    {textMsg && (
                      <p className="text-sm text-danger" role="alert">
                        {textMsg}
                      </p>
                    )}
                  </div>
                )}
                {TEXT_PRESETS.map((tp, i) => (
                  <button
                    key={tp.label}
                    onClick={() => addTextPreset(tp.layer)}
                    className={`press w-full rounded-btn border border-line-soft px-4 py-3 text-left hover:border-line ${i === 0 ? "text-xl font-bold" : i === 1 ? "text-base font-semibold" : "text-sm"}`}
                  >
                    {tp.label}
                  </button>
                ))}
              </div>
            )}
            {panel === "photo" && (
              <div className="space-y-3">
                <button onClick={() => fileRef.current?.click()} className="press w-full rounded-btn bg-brand-700 py-3 text-sm font-semibold text-white hover:bg-brand-800">
                  사진 올리기
                </button>
                <div className="grid grid-cols-2 gap-2">
                  {/* 판 있는 디자인은 판·나눈 조각(obj-)을 빼고 올린 사진만 */}
                  {[...new Set(layers.flatMap((l) => (l.kind === "image" && l.src && !(plate && (l.id === "plate" || l.id.startsWith("obj-"))) ? [l.src] : [])))].map((src) => (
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
            {panel === "size" && (
              <div className="space-y-4">
                {/* 처음 크기 (나눈 디자인): 맨 위에 두어 돌아갈 길이 되돌리기뿐이 아니게 (P-018 B7) */}
                {plate && origin && (
                  <button
                    type="button"
                    onClick={() => resizeDraft(origin)}
                    disabled={Boolean(redraw)}
                    className={`press w-full rounded-btn border px-3 py-2 text-left text-sm ${origin.id === size.id ? "border-brand-500 bg-brand-50 font-bold" : "border-line-soft hover:border-line"}`}
                  >
                    {originLabel(origin.width, origin.height)}
                  </button>
                )}
                {(["print", "online"] as const).map((g) => (
                  <div key={g}>
                    <p className="mb-1.5 text-xs text-muted">{g === "print" ? "인쇄용" : "온라인용"}</p>
                    <div className="space-y-1.5">
                      {/* 나눈 디자인은 손님이 고를 수 없는 X배너·현수막 크기를 빼고 (P-001 #25) */}
                      {BANNER_SIZES.filter((sz) => sz.group === g && !(plate && SPLIT_HIDDEN_SIZES.has(sz.id))).map((sz) => (
                        // 판 있는 디자인 + 비율이 크게 다른 크기 + 처음 결과 디자인을 앎 → "이 크기로 다시 그리기" (누르기 전에 1번 · 인쇄용 등급에만)
                        plate && sz.id !== size.id && source && REDRAW_ASPECT[sz.id] && ratioGap(plate, sz) >= SMALL_RATIO_GAP ? (
                          sizeResults[REDRAW_ASPECT[sz.id]] && REDRAW_ASPECT[sz.id] !== slotAspect ? (
                            // 이미 다시 그린 크기: 또 그리지 않고 그 그림으로 (무료)
                            <button key={sz.id} type="button" onClick={() => placePicture(sizeResults[REDRAW_ASPECT[sz.id]], REDRAW_ASPECT[sz.id], sz)} disabled={Boolean(redraw)} className="press w-full rounded-btn border border-line-soft px-3 py-2 text-left text-sm hover:border-line">
                              <span className="block">{sz.label}</span>
                              <span className="block text-xs text-muted">다시 그린 그림</span>
                            </button>
                          ) : confirmSize?.id === sz.id && !redraw ? (
                            // 누르면 바로 그리지 않고 한 번 묻는다 (P-018 A1, 기준집 4장: 비용 드는 버튼은 대상·수량을 보이고)
                            <div key={sz.id} className="space-y-2 rounded-btn border border-ink p-3" role="group" aria-label="다시 그리기 확인">
                              <p className="break-keep text-sm font-semibold text-ink">{`${sz.label} 크기로 다시 그릴까요?${usedTail("1번")}`}</p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmSize(null);
                                    void redrawAt(sz);
                                  }}
                                  className="press h-10 flex-1 rounded-btn bg-ink text-sm font-semibold text-white"
                                >
                                  다시 그리기
                                </button>
                                <button type="button" onClick={() => setConfirmSize(null)} className="press h-10 flex-1 rounded-btn border border-line text-sm font-semibold text-ink hover:bg-subtle">
                                  취소
                                </button>
                              </div>
                            </div>
                          ) : (
                          <button
                            key={sz.id}
                            onClick={() => {
                              setRedrawMsg(null);
                              setConfirmSize(sz);
                            }}
                            disabled={!hq || Boolean(redraw)}
                            className="press w-full rounded-btn border border-line-soft px-3 py-2 text-left text-sm hover:border-line disabled:text-muted"
                          >
                            <span className="block">{sz.label}</span>
                            <span className="block text-xs text-muted">
                              {redraw?.id === sz.id ? `다시 그리는 중 · ${elapsedLabel(redrawNow - redraw.at)}` : hq ? `이 크기로 다시 그리기${usedTail("1번")}` : `이 크기로 다시 그리기 · ${perkLabel("printHq")}`}
                            </span>
                          </button>
                          )
                        ) : (
                          <button
                            key={sz.id}
                            onClick={() => (template ? applyTemplate(template, sz) : resizeDraft(sz))}
                            disabled={Boolean(redraw)}
                            className={`press w-full rounded-btn border px-3 py-2 text-left text-sm ${sz.id === size.id ? "border-brand-500 bg-brand-50 font-bold" : "border-line-soft hover:border-line"}`}
                          >
                            {sz.label}
                          </button>
                        )
                      ))}
                    </div>
                  </div>
                ))}
                {/* 여백 색 (판 있는 디자인, 크기를 바꿔 남는 곳이 있을 때): 저절로 이어 칠한 가장자리 색을 바꾼다 — 배경 메뉴 대신 (P-016) */}
                {plate && edgeLayers.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs text-muted">여백 색</p>
                    <ColorRow value={String((edgeLayers[0] as { fill?: unknown }).fill ?? "#ffffff")} onChange={(c) => edgeLayers.forEach((e) => update(e.id, { fill: c } as Partial<Layer>))} />
                  </div>
                )}
                {redrawMsg && (
                  <p className="text-sm text-danger" role="alert">
                    {redrawMsg}
                  </p>
                )}
              </div>
            )}
            {/* 위치 옮기기·지우기 (P-025): 누르면 그림에서 골라지고(끌어서 옮김), 줄마다 지우기. 작은 조각도 휴대폰에서 고르기 쉽게 */}
            {panel === "move" && (
              <ul className="space-y-1.5" aria-label="옮기거나 지울 것">
                {pieces.map((l) => (
                  <li key={l.id} className={`flex items-center gap-2 rounded-btn border px-2 ${selectedId === l.id ? "border-brand-500 bg-brand-50" : "border-line-soft"}`}>
                    <button type="button" onClick={() => setSelectedId(l.id)} aria-pressed={selectedId === l.id} className="press flex min-h-12 min-w-0 flex-1 items-center gap-3 py-1 text-left">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-btn bg-subtle">
                        {l.kind === "image" && l.src ? (
                          // eslint-disable-next-line @next/next/no-img-element -- 이 디자인 조각
                          <img src={l.src} alt="" className="max-h-full max-w-full object-contain" />
                        ) : l.kind === "text" ? (
                          <span className="text-sm font-bold text-ink" aria-hidden>
                            가
                          </span>
                        ) : (
                          <span className="h-5 w-5 rounded-full" style={{ background: "fill" in l ? solidOf(l.fill as never) : "#d1d6db" }} aria-hidden />
                        )}
                      </span>
                      <span className="truncate text-sm text-ink">{pieceName(l)}</span>
                    </button>
                    <button type="button" onClick={() => removeLayer(l.id)} aria-label={`${pieceName(l)} 지우기`} className="press h-10 shrink-0 rounded-btn px-3 text-sm text-ink hover:bg-subtle">
                      지우기
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}

        {/* 가운데: 선택 도구 줄 + 캔버스 */}
        <main className="order-1 flex min-h-0 min-w-0 flex-1 flex-col md:order-none">
          {/* 줄 안 단추는 줄어들지 않고 가로로 넘긴다 (P-025: 휴대폰에서 "사진 바꾸기"·"글 고치기" 글자가 세로로 접혔음) */}
          <div className="flex h-12 shrink-0 items-center gap-1 overflow-x-auto whitespace-nowrap border-b border-line-soft px-3 [&>*]:shrink-0">
            {/* 휴대폰 확대·축소: 고른 것이 없을 때 이 줄 오른쪽에 (그림 위에 겹치지 않게) */}
            {!selected && <div className="ml-auto flex items-center gap-1 text-sm md:hidden">{zoomControls}</div>}
            {selected?.kind === "text" && (
              <>
                <button onClick={() => setEditing(selected.id)} className="press h-9 rounded-btn border border-line px-3 text-sm hover:bg-subtle">
                  글 고치기
                </button>
                {selected.from && source && changedTexts.length > 0 && <RetextButton busy={redraw?.id === "__text" ? redrawNow - redraw.at : null} locked={trialPlan} tail={usedTail("1번")} disabled={Boolean(redraw)} onClick={() => void redrawTexts()} />}
                <select
                  value={selected.font ?? "sans"}
                  onChange={(e) => update(selected.id, { font: e.target.value as TextLayer["font"] } as Partial<Layer>)}
                  aria-label="글꼴"
                  className="h-9 rounded-btn border border-line bg-white px-2 text-sm"
                >
                  {(["sans", "gothic", "neo", "suit", "wanted", "heavy", "bubble", "display", "maru", "serif", "round", "pen", "latin"] as const).map((f) => (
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
                {/* 그라데이션 글자는 시작 색으로 칠해서 글자색이 그 시작 색도 바꾼다 (P-022: 바꿔도 글자가 그대로였다) */}
                <ColorDot value={selected.fill} onChange={(fill) => update(selected.id, (selected.gradient ? { fill, gradient: { ...selected.gradient, from: fill } } : { fill }) as Partial<Layer>)} label="글자색" />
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
                {/* 그림 속 글자 → 고칠 수 있는 글자 층 (P-025 ③, 비용 없음) */}
                {isTextPiece(selected) && (
                  <button type="button" onClick={() => void toText(selected.id)} disabled={converting !== null} className="press h-9 rounded-btn border border-line px-3 text-sm font-semibold hover:bg-subtle disabled:text-muted">
                    {converting === selected.id ? "글자 읽는 중…" : "글자 수정"}
                  </button>
                )}
                <button onClick={() => fileRef.current?.click()} className="press h-9 rounded-btn border border-line px-3 text-sm hover:bg-subtle">
                  {selected.src ? "사진 바꾸기" : "사진 넣기"}
                </button>
                {plate ? null : selected.savedFrame ? (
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
            {/* 고른 것에 할 수 있는 일을 글자로 (2026-11-25 P-004: 아이콘만 있어 휴대폰에서 무엇인지 몰랐음, 동작 이름 표 "삭제") */}
            {selected && (
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {[
                  { label: "앞으로", title: "맨 앞으로", on: () => arrange("front") },
                  { label: "뒤로", title: "맨 뒤로", on: () => arrange("back") },
                  { label: "복제", title: "복제 (Ctrl+D)", on: duplicate },
                  { label: "삭제", title: "삭제 (Delete)", on: removeSelected },
                ].map((b) => (
                  <button key={b.label} type="button" onClick={b.on} title={b.title} className="press h-9 shrink-0 whitespace-nowrap rounded-btn px-2.5 text-sm text-ink hover:bg-subtle">
                    {b.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {textMsg && (
            <p className="shrink-0 border-b border-line-soft px-3 py-1.5 text-sm text-danger" role="alert">
              {textMsg}
            </p>
          )}
          <div
            ref={wrapRef}
            // 작업판 = 결과물 무대와 같은 subtle (P-012: 토큰 밖 #eef0f3 이었음)
            className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-subtle p-4 md:p-8"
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
                  else if (l && isTextPiece(l)) void toText(l.id);
                }}
                onDblTap={(e) => {
                  const l = layers.find((x) => x.id === e.target.id());
                  if (l?.kind === "text") setEditing(l.id);
                  else if (l && isTextPiece(l)) void toText(l.id);
                }}
              >
                <SharpLayer key={fontTick}>
                  <Rect
                    x={0}
                    y={0}
                    width={size.width}
                    height={size.height}
                    fill={background}
                    onClick={() => setSelectedId(null)}
                    onTap={() => setSelectedId(null)}
                  />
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
              {/* 내 디자인을 읽는 동안 (빈 판 대신) */}
              {!ready && <span className="absolute inset-0 flex items-center justify-center bg-white text-sm text-muted">불러오는 중…</span>}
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
            {/* 확대·축소 (PC). 휴대폰은 위 도구 줄 — 아래 판이 열리면 그림 아래쪽 가격 자리를 덮었다 (2026-11-28 팀장 점검) */}
            <div className="absolute bottom-4 right-4 hidden items-center gap-1 rounded-full border border-line bg-white px-2 py-1 text-sm shadow-sm md:flex">
              {zoomControls}
            </div>
          </div>
        </main>
        {/* 휴대폰 도구 줄 (맨 아래) */}
        <nav className="order-3 flex shrink-0 border-t border-line-soft md:hidden" aria-label="편집 메뉴">
          {panels.map((pn) => (
            <button
              key={pn.id}
              type="button"
              onClick={() => setPanel((cur) => (cur === pn.id ? null : pn.id))}
              aria-pressed={panel === pn.id}
              className={`press flex h-14 flex-1 flex-col items-center justify-center gap-0.5 break-keep text-[11px] leading-tight ${panel === pn.id ? "font-semibold text-brand-700" : "text-body"}`}
            >
              {pn.icon}
              {pn.label}
            </button>
          ))}
        </nav>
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

/** 원래 글씨 모양으로 다시 그리기 · 1번 사용 (P-025 ③ ①, 이름은 팀장 결정 그대로 · 누르기 전에 비용) */
function RetextButton({ busy, locked, tail, disabled, onClick, wide = false }: { busy: number | null; locked: boolean; tail: string; disabled: boolean; onClick: () => void; wide?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || locked}
      className={`press h-9 rounded-btn border border-line px-3 text-sm font-semibold text-ink hover:bg-subtle disabled:text-muted ${wide ? "h-11 w-full whitespace-normal break-keep" : ""}`}
    >
      {busy !== null ? `다시 그리는 중 · ${elapsedLabel(busy)}` : locked ? "원래 글씨 모양으로 다시 그리기 · 유료 전용" : `원래 글씨 모양으로 다시 그리기${tail}`}
    </button>
  );
}

function Sep() {
  return <span className="mx-1 h-6 w-px shrink-0 bg-line-soft" />;
}

/** 색 판 폭 (w-60) */
const COLOR_POP_W = 240;

/**
 * 색 동그라미 하나: 누르면 자주 쓰는 색 + 직접 고르기가 펼쳐진다.
 * 판은 화면 기준(fixed)으로 단추 바로 아래에 — 위 도구 줄이 가로 스크롤 상자(overflow-x-auto → 세로도 auto)라
 * 그 안에 absolute 로 두면 48px 줄 밖이 잘려 판이 보이지 않았다 (P-022 2026-11-29 대표 "수정 모드에서 글꼴 색깔 바꾸기 안 됨")
 */
function ColorDot({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={(e) => {
          if (at) return setAt(null);
          const r = e.currentTarget.getBoundingClientRect();
          setAt({ left: Math.max(8, Math.min(r.left, window.innerWidth - COLOR_POP_W - 8)), top: r.bottom + 8 });
        }}
        aria-label={label}
        title={label}
        className="press flex h-9 w-9 items-center justify-center rounded-btn hover:bg-subtle"
      >
        <span className="h-6 w-6 rounded-full border border-black/15" style={{ background: value }} />
      </button>
      {at && (
        <div className="fixed z-30 w-60 rounded-card border border-line bg-white p-3 shadow-xl" style={{ left: at.left, top: at.top }} onMouseLeave={() => setAt(null)}>
          <ColorRow
            value={value}
            onChange={(v) => {
              onChange(v);
              setAt(null);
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

/**
 * 내려받기. 줄마다 실제 파일 크기 (P-018 A3 2026-11-28 팀장 점검: 1080px JPG 에 "인쇄소용", 배경이 꽉 찬 PNG 에 "투명 배경"이 붙어 사실과 달랐다).
 * 인쇄용 고화질은 크기와 상관없이 늘 보인다 — 쓸 수 있으면 실제 크기와 횟수, 못 쓰면 "○○ 전용"
 */
function DownloadMenu({
  saving,
  hq,
  useTail,
  screenOnly,
  info,
  px,
  hqPx,
  onPick,
}: {
  saving: boolean;
  hq: boolean;
  /** "· 무료 2번 남음" · "· 1번 사용" (관리자 빈 글) */
  useTail: string;
  screenOnly: boolean;
  /** 인쇄 크기면 "420×594mm · 300dpi", 아니면 빈 글 */
  info: string;
  px: string;
  hqPx: string;
  onPick: (f: "jpg" | "png" | "hq") => void;
}) {
  const [open, setOpen] = useState(false);
  const row = "press flex w-full items-center justify-between gap-3 rounded-btn px-2 py-2.5 text-left text-sm hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50";
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} disabled={saving} className="press inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-btn bg-brand-700 px-3 text-sm sm:px-4 font-semibold text-white hover:bg-brand-800 disabled:opacity-60">
        {saving ? "만드는 중…" : "다운로드"}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-30 w-72 max-w-[calc(100vw-1.5rem)] rounded-card border border-line bg-white p-2 shadow-xl" onMouseLeave={() => setOpen(false)}>
          {info && <p className="px-2 py-1.5 text-xs text-muted">{info}</p>}
          {(["jpg", "png"] as const).map((f) => (
            <button
              key={f}
              type="button"
              disabled={screenOnly && f === "jpg"}
              onClick={() => {
                setOpen(false);
                onPick(f);
              }}
              className={row}
            >
              {f === "jpg" ? "JPG" : "PNG"}
              <span className="text-xs text-muted">{screenOnly && f === "jpg" ? perkLabel("printHq") : px}</span>
            </button>
          ))}
          <button
            type="button"
            disabled={!hq || screenOnly}
            onClick={() => {
              setOpen(false);
              onPick("hq");
            }}
            className={row}
          >
            인쇄용 고화질 JPG
            <span className="text-right text-xs text-muted">{hq && !screenOnly ? `${hqPx}${useTail}` : perkLabel("printHq")}</span>
          </button>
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
