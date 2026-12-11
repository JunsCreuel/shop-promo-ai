"use client";

import { useEffect, useRef, useState } from "react";
import { Rect, Stage } from "react-konva";
import type Konva from "konva";
import {
  BANNER_SIZES,
  exportPixels,
  screenPixels,
  sizeById,
  type Layer,
} from "@/components/banner-editor/templates";
import { LayerNode } from "@/components/banner-editor/nodes";
import { SharpLayer } from "@/components/banner-editor/SharpLayer";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "@/components/banner-editor/fonts";
import { WATERMARK_BG, addWatermark } from "@/components/banner-editor/watermark";
import { useSaveFiles } from "@/components/ui/saveFiles";
import type { SavedDesign } from "@/components/auto-banner/designsClient";

const FALLBACK = BANNER_SIZES.find((s) => s.id === "a3") ?? BANNER_SIZES[0];

/**
 * 예전 엔진·편집기 디자인의 디자인 화면 (P-016 구조 3 W2 "한 장" 모습): 저장된 캔버스를 그대로 크게 · 다운로드.
 * 다운로드는 결과 화면과 같은 요금제 규칙 — 무료 체험은 워터마크 + 화면용 크기, 나머지는 인쇄 크기 JPG.
 */
export default function CanvasDesign({
  design,
  watermark,
  screenOnly,
}: {
  design: SavedDesign;
  watermark: boolean;
  screenOnly: boolean;
}) {
  const size = sizeById(design.sizeId) ?? FALLBACK;
  const layers = design.layers as Layer[];
  const [fontFamily] = useState(() => canvasSansFamily());
  const [tick, setTick] = useState(0);
  const [w, setW] = useState(360);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const [busy, setBusy] = useState(false);
  const { save, retry } = useSaveFiles();

  useEffect(() => {
    const jobs: Promise<unknown>[] = [loadCanvasSans(fontFamily).then(() => document.fonts.ready)];
    for (const l of layers)
      if (l.kind === "text" && l.font && l.font !== "sans")
        jobs.push(loadFontFor(l.font, l.fontWeight, l.text, Boolean(l.italic)));
    let alive = true;
    void Promise.all(jobs).then(() => alive && setTick((t) => t + 1));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.min(440, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 화면 폭에 맞추되 세로로 긴 크기는 화면 높이의 70% 까지
  const k = Math.min(
    w / size.width,
    (typeof window === "undefined" ? 800 : window.innerHeight * 0.7) / size.height,
  );

  async function download() {
    const stage = stageRef.current;
    if (!stage || busy) return;
    setBusy(true);
    try {
      const out = screenOnly || watermark ? screenPixels(size) : exportPixels(size);
      const mime = screenOnly ? "image/png" : "image/jpeg";
      let blob = (await stage.toBlob({
        pixelRatio: out.w / (size.width * k),
        mimeType: mime,
        quality: 0.95,
      })) as Blob | null;
      if (!blob) return;
      if (watermark) blob = await addWatermark(blob, mime);
      const name = `${(design.title || "promo").replace(/\s+/g, "-")}-${out.w}x${out.h}${watermark ? "-preview" : ""}.${mime === "image/png" ? "png" : "jpg"}`;
      await save([{ blob, name }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div ref={wrapRef} className="flex justify-center rounded-panel bg-subtle p-4 sm:p-6">
        <div className="relative rounded-print bg-white shadow-object">
          <Stage
            ref={stageRef}
            width={size.width * k}
            height={size.height * k}
            scaleX={k}
            scaleY={k}
            listening={false}
          >
            <SharpLayer key={tick} listening={false}>
              <Rect width={size.width} height={size.height} fill={design.background} />
              {layers.map((l) => (
                <LayerNode key={l.id} layer={l} fontFamily={fontFamily} interactive={false} />
              ))}
            </SharpLayer>
          </Stage>
          {watermark && (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{ backgroundImage: WATERMARK_BG }}
            />
          )}
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-[var(--tabbar,0px)] z-10 flex items-center gap-3 border-t border-line bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:static md:border-0 md:p-0">
        {retry}
        <button
          type="button"
          onClick={() => void download()}
          disabled={busy}
          className="press inline-flex h-12 flex-1 items-center justify-center rounded-btn bg-brand-700 px-6 text-base font-semibold text-white hover:bg-brand-800 active:bg-brand-900 disabled:opacity-60 md:flex-none"
        >
          {busy ? "만드는 중…" : "다운로드"}
        </button>
      </div>
    </div>
  );
}
