"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { saveFiles } from "@/components/ui/saveFiles";
import { cutAt, editSeconds, type EditPlan } from "@/lib/reels/edit";
import { H, W, clipTime, cue, drawEdit, loadReelFont, type Accent, type ReelMedia } from "./drawReel";
import { encodeReel } from "./encodeReel";

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** 9:16 미리 보기 + 영상 뽑기 */
export function ReelPreview({ edit, media, shop, accent, blocked }: { edit: EditPlan; media: ReadonlyMap<string, ReelMedia>; shop: string; accent: Accent; blocked: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [made, setMade] = useState<{ url: string; blob: Blob; edit: EditPlan; accent: Accent; shop: string } | null>(null);
  const stop = useRef(false);
  const length = editSeconds(edit);
  const t = Math.min(time, length - 0.01);
  const busy = progress !== null;
  // 만든 뒤 고친 것이 없을 때만 완성 영상을 보인다
  const fresh = made && made.edit === edit && made.accent === accent && made.shop === shop ? made : null;
  const still = !playing && !busy && !fresh;

  const draw = useCallback(
    (at: number) => {
      const g = canvas.current?.getContext("2d");
      if (g) drawEdit(g, edit, media, accent, at);
    },
    [edit, media, accent],
  );

  // 멈춰 있을 때: 그 시각의 화면 한 장
  useEffect(() => {
    if (!still) return;
    let alive = true;
    const at = cutAt(edit, t);
    const cut = edit.cuts[at.index];
    const m = cut && media.get(cut.source);
    const show = () => alive && draw(t);
    void loadReelFont(edit.cuts.flatMap((c) => c.texts.map((x) => x.text)).join(" ")).then(show);
    if (m?.kind !== "video") return () => void (alive = false);
    m.el.addEventListener("seeked", show);
    cue(m.el, clipTime(m, cut.from + at.local));
    return () => {
      alive = false;
      m.el.removeEventListener("seeked", show);
    };
  }, [still, edit, media, t, draw]);

  // 재생
  const from = useRef(0);
  useEffect(() => {
    if (!playing) return;
    const begin = performance.now() - from.current * 1000;
    let raf = 0;
    let shown = -1;
    const pause = () => media.forEach((m) => m.kind === "video" && m.el.pause());
    const tick = () => {
      const now = (performance.now() - begin) / 1000;
      if (now >= length) {
        setPlaying(false);
        setTime(0);
        return;
      }
      const at = cutAt(edit, now);
      if (at.index !== shown) {
        pause();
        shown = at.index;
        const cut = edit.cuts[at.index];
        const m = media.get(cut.source);
        if (m?.kind === "video") {
          cue(m.el, clipTime(m, cut.from + at.local));
          void m.el.play().catch(() => undefined);
        }
      }
      draw(now);
      setTime(now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      pause();
    };
  }, [playing, edit, media, length, draw]);

  useEffect(() => () => void (made && URL.revokeObjectURL(made.url)), [made]);
  useEffect(() => () => void (stop.current = true), []);

  async function make() {
    setPlaying(false);
    setError("");
    setMade(null);
    stop.current = false;
    setProgress(0);
    try {
      const blob = await encodeReel({ edit, media, accent, onProgress: setProgress, stopped: () => stop.current });
      if (blob) setMade({ url: URL.createObjectURL(blob), blob, edit, accent, shop });
    } catch (e) {
      console.warn("[reels]", e);
      const message = e instanceof Error ? e.message : "";
      setError(/[가-힣]/.test(message) ? message : "영상을 만들지 못했어요. 다시 눌러 주세요.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-panel bg-subtle p-4">
        {fresh ? (
          <video src={fresh.url} controls playsInline className="mx-auto block aspect-[9/16] w-full max-w-[300px] rounded-print bg-ink shadow-object" aria-label="완성한 릴스" />
        ) : (
          <canvas ref={canvas} width={W} height={H} className="mx-auto block aspect-[9/16] w-full max-w-[300px] rounded-print shadow-object" aria-label="릴스 미리 보기" />
        )}
      </div>
      {!fresh && (
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={busy || !media.size}
            onClick={() => {
              from.current = t;
              setPlaying((p) => !p);
            }}
          >
            {playing ? "멈춤" : "재생"}
          </Button>
          <input
            type="range"
            min={0}
            max={length}
            step={0.1}
            value={t}
            disabled={busy}
            onChange={(e) => {
              setPlaying(false);
              setTime(Number(e.target.value));
            }}
            aria-label="재생 위치"
            className="h-11 min-w-0 flex-1 accent-ink"
          />
          <span className="text-sm text-muted tabular-nums">
            {clock(t)} / {length.toFixed(1)}초
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {fresh ? (
        <div className="flex gap-2">
          <Button block onClick={() => void saveFiles([{ blob: fresh.blob, name: `${shop.replace(/[\\/:*?"<>|]/g, "") || "릴스"}-릴스.mp4` }])}>
            다운로드 ({(fresh.blob.size / 1024 / 1024).toFixed(1)}MB)
          </Button>
          <Button variant="secondary" className="shrink-0" onClick={() => setMade(null)}>
            고치기
          </Button>
        </div>
      ) : busy ? (
        <div className="flex gap-2">
          <Button block disabled>
            만드는 중 {Math.round((progress ?? 0) * 100)}%
          </Button>
          <Button variant="secondary" className="shrink-0" onClick={() => void (stop.current = true)}>
            취소
          </Button>
        </div>
      ) : (
        <Button block disabled={blocked || !media.size} onClick={() => void make()}>
          영상 만들기
        </Button>
      )}
    </div>
  );
}
