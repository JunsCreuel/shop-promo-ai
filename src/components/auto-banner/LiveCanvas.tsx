"use client";

import type Konva from "konva";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { Stage, Transformer } from "react-konva";
import { SharpLayer } from "@/components/banner-editor/SharpLayer";
import { LayerNode } from "../banner-editor/nodes";
import { fontFamilyOf } from "../banner-editor/fonts";
import type { Layer, TextLayer } from "../banner-editor/templates";
import type { SetItem } from "./compose";
import { WATERMARK_BG } from "../banner-editor/watermark";

/**
 * 결과 화면에서 바로 고치기.
 * - 글·사진·무늬를 누르면 선택(크기 조절 상자) → 끌어서 옮기기, 모서리로 크기 바꾸기
 * - 선택한 글 위에 떠 있는 도구 막대: 글자 크기 −/+, 굵게, 색, 정렬, 지우기
 * - 글을 두 번 누르면 그 자리에서 바로 고친다
 * - Ctrl+Z / Ctrl+Shift+Z 되돌리기·다시, Delete 지우기, Esc 선택 풀기
 * 바뀐 레이어는 onChange 로 넘긴다 (화면이 "직접 수정" 버전으로 남김). 바탕 판(rect·ellipse)은 고르지 않는다.
 */

const WEIGHTS: TextLayer["fontWeight"][] = ["400", "700", "800"];

export function LiveCanvas({
  item,
  fontFamily,
  maxH,
  onChange,
  snapshotRef,
  exportRef,
  watermark = false,
}: {
  item: SetItem;
  fontFamily: string;
  maxH: number;
  onChange: (layers: Layer[]) => void;
  /** 내 디자인 목록용 작은 그림을 뽑는 함수를 여기에 넣어 준다 (선택 상자는 빼고 찍음) */
  snapshotRef?: MutableRefObject<(() => string | null) | null>;
  /** 파일로 뽑는 함수를 여기에 넣어 준다 (다운로드). 폭을 안 주면 item.size 그대로, 형식을 안 주면 PNG */
  exportRef?: MutableRefObject<
    ((opts?: { width?: number; mime?: "image/png" | "image/jpeg" }) => Promise<Blob | null>) | null
  >;
  /** 무료 체험: 캔버스 위에 워터마크 */
  watermark?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const [w, setW] = useState(600);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [box, setBox] = useState<{ x: number; y: number; width: number; height: number } | null>(
    null,
  );
  const hist = useRef<{ past: Layer[][]; future: Layer[][] }>({ past: [], future: [] });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const k = Math.min(w / item.size.width, maxH / item.size.height);

  useEffect(() => {
    if (!snapshotRef) return;
    snapshotRef.current = () => {
      const stage = stageRef.current;
      const tr = trRef.current;
      if (!stage) return null;
      const keep = tr?.nodes() ?? [];
      tr?.nodes([]);
      try {
        const ratio = Math.min(2, 360 / Math.max(1, stage.width()));
        return stage.toDataURL({ mimeType: "image/jpeg", quality: 0.8, pixelRatio: ratio });
      } catch {
        return null; // 다른 주소 사진이 섞이면 못 찍는다 (목록에는 그림 없이)
      } finally {
        tr?.nodes(keep);
      }
    };
    return () => {
      snapshotRef.current = null;
    };
  }, [snapshotRef]);
  useEffect(() => {
    if (!exportRef) return;
    exportRef.current = async (opts) => {
      const stage = stageRef.current;
      const tr = trRef.current;
      if (!stage) return null;
      const keep = tr?.nodes() ?? [];
      tr?.nodes([]);
      try {
        return (await stage.toBlob({
          mimeType: opts?.mime ?? "image/png",
          quality: 0.95,
          pixelRatio: (opts?.width ?? item.size.width) / Math.max(1, stage.width()),
        })) as Blob | null;
      } catch {
        return null;
      } finally {
        tr?.nodes(keep);
      }
    };
    return () => {
      exportRef.current = null;
    };
  }, [exportRef, item.size.width]);
  const layers = item.layers;
  const selected = layers.find((l) => l.id === selectedId) ?? null;
  const pickable = (l: Layer) => l.kind === "text" || l.kind === "image" || l.kind === "path";

  // 디자인에 쓰인 색 (도구 막대 색 고르기)
  const palette = useMemo(() => {
    const set = new Set<string>(["#1a1a1a", "#ffffff"]);
    for (const l of layers) {
      const f = (l as { fill?: unknown }).fill;
      if (typeof f === "string" && /^#[0-9a-fA-F]{6}$/.test(f)) set.add(f.toLowerCase());
      else if (f && typeof f === "object" && "from" in f)
        set.add(String((f as { from: string }).from).toLowerCase());
    }
    return [...set].slice(0, 8);
  }, [layers]);

  function commit(next: Layer[]) {
    const h = hist.current;
    h.past.push(layers);
    if (h.past.length > 50) h.past.shift();
    h.future = [];
    onChange(next);
  }
  function patch(id: string, p: Partial<Layer>) {
    commit(layers.map((l) => (l.id === id ? ({ ...l, ...p } as Layer) : l)));
  }
  function remove(id: string) {
    setSelectedId(null);
    commit(layers.filter((l) => l.id !== id));
  }

  // 선택한 요소에 크기 조절 상자 + 도구 막대 위치
  useLayoutEffect(() => {
    const tr = trRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const node = selectedId ? stage.findOne(`#${selectedId}`) : null;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
    setBox(node ? node.getClientRect() : null);
  }, [selectedId, layers, k]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (editing || (e.target as HTMLElement)?.closest?.("input, textarea")) return;
      const h = hist.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        const from = e.shiftKey ? h.future.pop() : h.past.pop();
        if (!from) return;
        (e.shiftKey ? h.past : h.future).push(layers);
        onChange(from);
        return;
      }
      if (!selectedId) return;
      if (e.key === "Escape") setSelectedId(null);
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove(selectedId);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const text = selected?.kind === "text" ? selected : null;
  const editLayer = layers.find((l) => l.id === editing && l.kind === "text") as
    TextLayer | undefined;

  return (
    <div ref={boxRef} className="relative flex w-full justify-center">
      <div
        className="relative"
        style={{ width: Math.round(item.size.width * k), height: Math.round(item.size.height * k) }}
      >
        <Stage
          ref={stageRef}
          width={Math.max(1, Math.round(item.size.width * k))}
          height={Math.max(1, Math.round(item.size.height * k))}
          scaleX={k}
          scaleY={k}
          onMouseDown={(e) => {
            const id = e.target.id();
            if (e.target === e.target.getStage() || !layers.some((l) => l.id === id && pickable(l)))
              setSelectedId(null);
          }}
          onTouchStart={(e) => e.target === e.target.getStage() && setSelectedId(null)}
          onDblClick={(e) => {
            const l = layers.find((x) => x.id === e.target.id());
            if (l?.kind === "text") setEditing(l.id);
          }}
          onDblTap={(e) => {
            const l = layers.find((x) => x.id === e.target.id());
            if (l?.kind === "text") setEditing(l.id);
          }}
          className="rounded-card shadow-sm ring-1 ring-black/5"
        >
          <SharpLayer>
            {layers.map((l) => (
              <LayerNode
                key={l.id}
                layer={editing === l.id ? { ...l, opacity: 0 } : l}
                fontFamily={fontFamily}
                interactive={pickable(l)}
                onSelect={() => setSelectedId(l.id)}
                onChange={(p) => patch(l.id, p)}
              />
            ))}
            <Transformer
              ref={trRef}
              rotateEnabled={false}
              keepRatio={selected?.kind === "text" || selected?.kind === "path"}
              anchorSize={8}
              borderStroke="#c4501a"
              anchorStroke="#c4501a"
              anchorCornerRadius={4}
              enabledAnchors={
                selected?.kind === "text"
                  ? [
                      "middle-left",
                      "middle-right",
                      "top-left",
                      "top-right",
                      "bottom-left",
                      "bottom-right",
                    ]
                  : undefined
              }
            />
          </SharpLayer>
        </Stage>
        {watermark && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ backgroundImage: WATERMARK_BG }}
          />
        )}

        {/* 선택한 글 위에 떠 있는 도구 막대 */}
        {text && box && !editing && (
          <div
            className="absolute z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-line bg-white px-1.5 py-1 shadow-lg"
            style={{
              left: Math.min(Math.max(box.x + box.width / 2, 140), item.size.width * k - 140),
              top: Math.max(box.y - 52, 4),
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <Tool
              label="글자 작게"
              onClick={() =>
                patch(text.id, { fontSize: Math.max(8, Math.round(text.fontSize * 0.9)) })
              }
            >
              A−
            </Tool>
            <Tool
              label="글자 크게"
              onClick={() => patch(text.id, { fontSize: Math.round(text.fontSize * 1.1) })}
            >
              A+
            </Tool>
            <Tool
              label="굵게"
              active={Number(text.fontWeight) >= 700}
              onClick={() =>
                patch(text.id, { fontWeight: Number(text.fontWeight) >= 700 ? "400" : WEIGHTS[1] })
              }
            >
              <b>B</b>
            </Tool>
            <span className="mx-1 h-5 w-px bg-line-soft" />
            {palette.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`글자 색 ${c}`}
                onClick={() => patch(text.id, { fill: c })}
                className={`press h-6 w-6 shrink-0 rounded-full border border-black/10 ${text.fill.toLowerCase() === c ? "ring-2 ring-ink ring-offset-1" : ""}`}
                style={{ background: c }}
              />
            ))}
            <label
              className="press relative h-6 w-6 shrink-0 cursor-pointer overflow-hidden rounded-full border border-black/10 bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]"
              aria-label="다른 색"
            >
              <input
                type="color"
                value={text.fill.slice(0, 7)}
                onChange={(e) => patch(text.id, { fill: e.target.value })}
                className="absolute inset-0 opacity-0"
              />
            </label>
            <span className="mx-1 h-5 w-px bg-line-soft" />
            {(["left", "center", "right"] as const).map((a) => (
              <Tool
                key={a}
                label={a === "left" ? "왼쪽 정렬" : a === "center" ? "가운데 정렬" : "오른쪽 정렬"}
                active={text.align === a}
                onClick={() => patch(text.id, { align: a })}
              >
                {a === "left" ? "⇤" : a === "center" ? "≡" : "⇥"}
              </Tool>
            ))}
            <span className="mx-1 h-5 w-px bg-line-soft" />
            <Tool label="글 고치기" onClick={() => setEditing(text.id)}>
              ✎
            </Tool>
            <Tool label="지우기" onClick={() => remove(text.id)}>
              ✕
            </Tool>
          </div>
        )}
        {selected && selected.kind !== "text" && box && (
          <div
            className="absolute z-10 -translate-x-1/2 rounded-full border border-line bg-white px-1.5 py-1 shadow-lg"
            style={{ left: box.x + box.width / 2, top: Math.max(box.y - 44, 4) }}
          >
            <Tool label="지우기" onClick={() => remove(selected.id)}>
              ✕
            </Tool>
          </div>
        )}

        {/* 그 자리에서 글 고치기 */}
        {editLayer && (
          <InlineText
            layer={editLayer}
            k={k}
            fontFamily={fontFamilyOf(editLayer.font, fontFamily)}
            onDone={(value) => {
              setEditing(null);
              if (value !== null && value !== editLayer.text) patch(editLayer.id, { text: value });
            }}
          />
        )}
      </div>
    </div>
  );
}

function Tool({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`press inline-flex h-8 min-w-8 items-center justify-center whitespace-nowrap rounded-full px-2 text-sm ${active ? "bg-ink text-white" : "text-ink hover:bg-subtle"}`}
    >
      {children}
    </button>
  );
}

/** 밝은 글자인지 (그 자리 고치기 바탕을 어둡게 깔려고) */
function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1, 7), 16);
  if (Number.isNaN(n)) return false;
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 170;
}

export function InlineText({
  layer,
  k,
  fontFamily,
  onDone,
}: {
  layer: TextLayer;
  k: number;
  fontFamily: string;
  onDone: (v: string | null) => void;
}) {
  const [value, setValue] = useState(layer.text);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);
  // 줄 수에 맞춰 높이를 늘린다
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onDone(value)}
      onKeyDown={(e) => {
        if (e.key === "Escape") onDone(null);
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) onDone(value);
      }}
      className={`absolute z-20 resize-none overflow-hidden rounded-sm p-0 outline-2 outline-brand-500 ${isLight(layer.fill) ? "bg-black/50" : "bg-white/85"}`}
      style={{
        left: layer.x * k,
        top: layer.y * k,
        width: layer.width * k,
        fontFamily,
        fontSize: layer.fontSize * k,
        fontWeight: Number(layer.fontWeight),
        lineHeight: layer.lineHeight ?? 1,
        letterSpacing: (layer.letterSpacing ?? 0) * k,
        textAlign: layer.align,
        color: layer.fill,
      }}
    />
  );
}
