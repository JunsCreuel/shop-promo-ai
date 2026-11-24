"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { SetItem } from "@/components/auto-banner/compose";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "@/components/banner-editor/fonts";
import { codeExportWidth } from "./index";

// 그리기 판(Konva)은 브라우저에서만
const LiveCanvas = dynamic(() => import("@/components/auto-banner/LiveCanvas").then((m) => m.LiveCanvas), { ssr: false });

type Exporter = (opts?: { width?: number; mime?: "image/png" | "image/jpeg" }) => Promise<Blob | null>;

/**
 * 코드 템플릿 칸 하나를 그림 파일로 (2026-11-22): 화면 밖에 그리기 판을 숨겨 두고, 글꼴을 받은 뒤 JPEG 로 뽑아 data URL 로 넘긴다.
 * 결과 칸에는 그림 AI 칸과 똑같이 그림으로 들어간다 (내 디자인 저장·다운로드도 같은 길).
 */
export function CodeSlot({ item, onDone, onFail }: { item: SetItem; onDone: (dataUrl: string) => void; onFail: () => void }) {
  const exportRef = useRef<Exporter | null>(null);
  const [fontFamily] = useState(() => canvasSansFamily());
  const [ready, setReady] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    let alive = true;
    const jobs: Promise<unknown>[] = [loadCanvasSans(fontFamily)];
    for (const l of item.layers) if (l.kind === "text" && l.font && l.font !== "sans") jobs.push(loadFontFor(l.font, l.fontWeight, l.text));
    void Promise.all(jobs)
      .catch(() => null)
      .then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [item, fontFamily]);

  useEffect(() => {
    if (!ready || done.current) return;
    let alive = true;
    void (async () => {
      // 판이 붙고 한 번 그려질 때까지 잠깐 기다린다
      for (let t = 0; t < 50 && !exportRef.current; t++) await new Promise((r) => setTimeout(r, 100));
      await new Promise((r) => setTimeout(r, 200));
      const blob = await exportRef.current?.({ width: codeExportWidth(item.size), mime: "image/jpeg" }).catch(() => null);
      if (!alive || done.current) return;
      done.current = true;
      if (!blob) return onFail();
      const url = await new Promise<string | null>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => resolve(null);
        r.readAsDataURL(blob);
      });
      if (url) onDone(url);
      else onFail();
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 글꼴이 준비되면 한 번
  }, [ready]);

  return (
    <div aria-hidden className="pointer-events-none fixed left-[-10000px] top-0 w-[480px] opacity-0">
      {ready && <LiveCanvas item={item} fontFamily={fontFamily} maxH={640} onChange={() => {}} exportRef={exportRef} />}
    </div>
  );
}
