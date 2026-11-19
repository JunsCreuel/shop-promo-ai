"use client";

import { useEffect, useRef } from "react";

/**
 * 편집기 "고치기" (2026-11-19 사용자 "지우개랑 이것도 떼기", 둘 다 50크레딧): 원본 크기로 나눈 디자인(맨 아래 배경 판 id "plate")에서만.
 *   지우개 = 배경에 붓으로 칠한 곳만 지우고 메운다 (/api/auto/erase)
 *   이것도 떼기 = 배경에서 누른 물건을 오려 새 레이어로, 그 자리는 메운다 (/api/auto/detach)
 * 칠한 자리는 원래 그림 좌표로 모아 두고, 지울 때 원본 크기 마스크(흰색 = 지울 곳)로 그린다.
 */
export type FixTool = "brush" | "pick" | null;
export type Stroke = { r: number; pts: { x: number; y: number }[] };

/** 칠한 자리 → 원본 크기 마스크 PNG (검정 바탕, 흰 붓 자국) */
export function strokesToMask(strokes: Stroke[], w: number, h: number): string {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return "";
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  paint(g, strokes, "#fff");
  return c.toDataURL("image/png");
}

function paint(g: CanvasRenderingContext2D, strokes: Stroke[], color: string) {
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const s of strokes) {
    if (s.pts.length === 1) {
      g.beginPath();
      g.arc(s.pts[0].x, s.pts[0].y, s.r, 0, Math.PI * 2);
      g.fill();
      continue;
    }
    g.lineWidth = s.r * 2;
    g.beginPath();
    s.pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.stroke();
  }
}

/** 그림 위에 덮는 판: 붓이면 칠하기, 떼기면 누른 자리를 알려 줌. 좌표는 원래 그림 기준 */
export function FixOverlay({ tool, w, h, scale, brush, strokes, onStrokes, onPick }: { tool: FixTool; w: number; h: number; scale: number; brush: number; strokes: Stroke[]; onStrokes: (s: Stroke[]) => void; onPick: (x: number, y: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<Stroke | null>(null);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    paint(g, strokes, "rgba(243, 112, 33, 0.45)");
  }, [strokes, scale]);

  if (!tool) return null;
  const at = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
  };
  return (
    <canvas
      ref={ref}
      width={Math.round(w * scale)}
      height={Math.round(h * scale)}
      className={`absolute inset-0 touch-none ${tool === "brush" ? "cursor-crosshair" : "cursor-pointer"}`}
      style={{ width: w * scale, height: h * scale }}
      onPointerDown={(e) => {
        const p = at(e);
        if (tool === "pick") return onPick(p.x, p.y);
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        drawing.current = { r: brush, pts: [p] };
        onStrokes([...strokes, drawing.current]);
      }}
      onPointerMove={(e) => {
        const d = drawing.current;
        if (!d) return;
        d.pts.push(at(e));
        onStrokes([...strokes.slice(0, -1), { ...d, pts: [...d.pts] }]);
      }}
      onPointerUp={() => (drawing.current = null)}
      onPointerCancel={() => (drawing.current = null)}
    />
  );
}
