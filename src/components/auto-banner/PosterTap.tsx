"use client";

import { CloseMark } from "@/components/ui/CloseMark";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { SizeTarget } from "./agent/resultPlan";
import { BG_COLORS, FONTS, FONT_IDS, NO_TWEAK, nowPx, paintTweak, sizeSteps, tapInstruction, tweaked, type Nat, type Rect, type Tweak } from "./posterTweak";

/**
 * 시안을 누르면 고르는 카드 (2026-12-07 대표 "클릭하면 폰트나 글자 크기 위치를 쉽게 바꿀 수 있게 · 배경 사진이나 색깔도 내가 선택하고" → B안 "웅 B안으로 진행해").
 * 시안은 그림 한 장 그대로. 글자를 누르면 서버가 그 자리의 글을 찾고(/api/auto/locate, 한 번 약 1원) → 시안 위에서 끌어 옮기고 크기(px) · 글꼴을 고르면 미리 보인다(코드, 0원).
 * 글자가 아닌 곳을 누르면 배경 색 · 사진 고르기. "수정 반영하기"를 눌러야 그 시안을 고쳐 그린다(revise, 1회 사용 — 디테일 수정과 같은 길).
 */
type Bg = { name: string; hex: string };
type Props = {
  image: string;
  alt: string;
  /** 저장된 시안이면 디자인 · 칸 (아직 저장 중이면 null) */
  where: () => { designId: string; slot: number } | null;
  /** 그 시안을 그린 글 줄 (누를 때 읽음) */
  lines: () => readonly string[];
  label: string;
  /** 누를 수 없는 까닭 (무료 체험이면 buy = 요금제로) */
  locked: string | null;
  buy: boolean;
  disabled: boolean;
  onOpen?: () => void;
  onRun: (instruction: string, photo?: string) => void;
};

/** 올린 사진을 긴 변 1600 JPEG 로 (서버 revise.photo 4MB 안) */
async function shrinkPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.86);
}

export function PosterTap({ image, alt, where, lines, label, locked, buy, disabled, onOpen, onRun }: Props) {
  const [open, setOpen] = useState(false);
  const [finding, setFinding] = useState<[number, number] | null>(null);
  const [target, setTarget] = useState<SizeTarget | null>(null);
  const [mode, setMode] = useState<"text" | "bg">("text");
  const [tw, setTw] = useState<Tweak>(NO_TWEAK);
  const [bg, setBg] = useState<Bg | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [nat, setNat] = useState<Nat | null>(null);
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  /** 지금 글자가 그려진 자리 (그림 픽셀) */
  const drawn = useRef<Rect | null>(null);
  const drag = useRef<{ x: number; y: number; off: [number, number]; onText: boolean; moved: boolean } | null>(null);

  useEffect(() => {
    let off = false;
    if (open && nat && img.current && canvas.current)
      void paintTweak(canvas.current, img.current, target, tw, () => !off).then((r) => {
        if (!off) drawn.current = r;
      });
    return () => {
      off = true;
    };
  }, [open, nat, target, tw]);

  /** 화면 자리 → 그림 픽셀 · % */
  const toImage = (el: Element, cx: number, cy: number) => {
    const r = el.getBoundingClientRect();
    const fx = Math.min(1, Math.max(0, (cx - r.left) / r.width));
    const fy = Math.min(1, Math.max(0, (cy - r.top) / r.height));
    return { px: [fx * (nat?.w ?? 0), fy * (nat?.h ?? 0)] as [number, number], pct: [fx * 100, fy * 100] as [number, number] };
  };

  async function locate(pct: [number, number]) {
    if (finding) return;
    // 그림이 캐시에서 먼저 열리면 onLoad 가 화면이 붙기 전에 지나가 크기를 못 받음 (2026-12-07 실서버: 다시 불러온 뒤 미리보기가 빈 칸)
    const el = img.current;
    if (!nat && el?.naturalWidth) setNat({ w: el.naturalWidth, h: el.naturalHeight });
    const w = where();
    if (!w) return setMsg("시안을 저장하는 중이에요. 잠시 뒤 다시 눌러 주세요.");
    setMsg(null);
    onOpen?.();
    const said = lines();
    if (!said.length) {
      setMode("bg");
      setOpen(true);
      return;
    }
    setFinding(pct);
    try {
      const res = await fetch("/api/auto/locate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...w, lines: said.slice(0, 18), x: pct[0], y: pct[1] }) });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; target?: SizeTarget | null; limited?: boolean; failed?: boolean; message?: string } | null;
      if (!res.ok || !data?.ok) return setMsg(data?.message ?? "글자를 찾지 못했어요.");
      const t = data.target ?? null;
      if (t) {
        // 다른 글을 누르면 그 글을 새로 고른다 (한 번에 글 하나)
        if (!target || t.text !== target.text) {
          setTarget(t);
          setTw(NO_TWEAK);
        }
        setMode("text");
      } else {
        setMode("bg");
        if (data.limited || data.failed) setMsg("글자를 찾지 못했어요. 디테일 수정으로 말씀해 주세요.");
      }
      setOpen(true);
    } catch {
      setMsg("글자를 찾지 못했어요.");
    } finally {
      setFinding(null);
    }
  }

  function down(e: ReactPointerEvent<HTMLCanvasElement>) {
    const p = toImage(e.currentTarget, e.clientX, e.clientY);
    const r = drawn.current;
    const pad = nat ? nat.w * 0.02 : 0;
    const onText = mode === "text" && Boolean(r && p.px[0] >= r.x - pad && p.px[0] <= r.x + r.w + pad && p.px[1] >= r.y - pad && p.px[1] <= r.y + r.h + pad);
    const center: [number, number] = r ? [r.x + r.w / 2, r.y + r.h / 2] : p.px;
    drag.current = { x: e.clientX, y: e.clientY, off: [p.px[0] - center[0], p.px[1] - center[1]], onText, moved: false };
    if (onText) e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: ReactPointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    if (!d?.onText) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    const p = toImage(e.currentTarget, e.clientX, e.clientY);
    setTw((t) => ({ ...t, at: [p.px[0] - d.off[0], p.px[1] - d.off[1]] }));
  }
  function up(e: ReactPointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    drag.current = null;
    // 끌지 않고 누른 것 = 다른 글 · 배경 고르기 (지금 글 위를 누른 것은 그대로)
    if (d && !d.moved && !d.onText) void locate(toImage(e.currentTarget, e.clientX, e.clientY).pct);
  }

  function close() {
    setOpen(false);
    setTarget(null);
    setTw(NO_TWEAK);
    setBg(null);
    setPhoto(null);
    setMsg(null);
    setMode("text");
  }
  const changed = tweaked(tw) || Boolean(bg) || Boolean(photo);
  function run() {
    const instruction = tapInstruction(target, nat, tw, bg, Boolean(photo));
    if (!instruction) return;
    const pic = photo ?? undefined;
    close();
    onRun(instruction, pic);
  }
  async function pickPhoto(f: File | undefined) {
    if (!f) return;
    try {
      setPhoto(await shrinkPhoto(f));
      setBg(null);
      setMsg(null);
    } catch {
      setMsg("사진을 열지 못했어요.");
    }
  }

  const now = target && nat ? nowPx(target, nat) : 0;
  const chip = (on: boolean) => `press h-9 rounded-full border px-3 text-sm font-semibold ${on ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-body"}`;

  return (
    <div>
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- 고른 시안 (저장된 그림 주소). 고르는 동안은 캔버스에 옮겨 그림 */}
        <img
          ref={img}
          src={image}
          alt={alt}
          crossOrigin="anonymous"
          onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          onClick={(e) => void locate(toImage(e.currentTarget, e.clientX, e.clientY).pct)}
          className={`block w-full cursor-pointer rounded-print bg-white shadow-object ${open ? "hidden" : ""}`}
        />
        {open && (
          <canvas
            ref={canvas}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={() => (drag.current = null)}
            aria-label={`${alt} · 고르는 중`}
            className={`block h-auto w-full cursor-pointer rounded-print bg-white shadow-object ${mode === "text" ? "touch-none" : ""}`}
          />
        )}
        {!open && !finding && (
          <span className="pointer-events-none absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-ink shadow-object" aria-hidden>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
              <path d="m13.5 6.5 4 4" />
            </svg>
          </span>
        )}
        {finding && (
          <span className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-brand-500/70" style={{ left: `${finding[0]}%`, top: `${finding[1]}%` }} aria-hidden />
        )}
      </div>
      {finding && (
        <p className="mt-2 flex items-center gap-2 text-sm text-muted" role="status">
          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-brand-500" aria-hidden />
          찾고 있어요
        </p>
      )}
      {!open && msg && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {msg}
        </p>
      )}
      {open && (
        <div className="mt-3 space-y-3 rounded-card border border-line bg-white p-3">
          <div className="flex items-center gap-2">
            <div className="flex flex-1 gap-2" role="group" aria-label="고칠 곳">
              <button type="button" onClick={() => setMode("text")} disabled={!target} aria-pressed={mode === "text"} className={`${chip(mode === "text")} disabled:border-line-soft disabled:text-faint`}>
                글자
              </button>
              <button type="button" onClick={() => setMode("bg")} aria-pressed={mode === "bg"} className={chip(mode === "bg")}>
                배경
              </button>
            </div>
            <button type="button" onClick={close} aria-label="닫기" className="press -mr-1 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink hover:text-body">
              <CloseMark size={30} />
            </button>
          </div>

          {mode === "text" && target && (
            <div className="space-y-3">
              <p className="break-keep text-base font-semibold text-ink">{target.text}</p>
              {nat && (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-2" role="group" aria-label="글자 크기">
                    {sizeSteps(now).map((n) => (
                      <button key={n} type="button" onClick={() => setTw((t) => ({ ...t, px: t.px === n ? null : n }))} aria-pressed={tw.px === n} className={`${chip(tw.px === n)} tabular-nums`}>
                        {n}px
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted tabular-nums">지금 약 {now}px</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2" role="group" aria-label="글꼴">
                {FONT_IDS.map((f) => (
                  <button key={f} type="button" onClick={() => setTw((t) => ({ ...t, font: t.font === f ? null : f }))} aria-pressed={tw.font === f} style={{ fontFamily: FONTS[f].css, fontWeight: FONTS[f].weight }} className={chip(tw.font === f).replace("font-semibold", "")}>
                    {FONTS[f].name}
                  </button>
                ))}
              </div>
              {tw.at && nat && (
                <button type="button" onClick={() => setTw((t) => ({ ...t, at: null }))} className="press -ml-1 inline-flex min-h-9 items-center rounded-btn px-1 text-sm font-semibold text-body hover:text-ink">
                  원래 자리로
                </button>
              )}
            </div>
          )}

          {mode === "bg" && (
            <div className="space-y-3">
              <div className="grid grid-cols-6 gap-2" role="group" aria-label="배경색">
                {BG_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => {
                      setBg((b) => (b?.hex === c.hex ? null : c));
                      setPhoto(null);
                    }}
                    aria-pressed={bg?.hex === c.hex}
                    aria-label={c.name}
                    title={c.name}
                    style={{ backgroundColor: c.hex }}
                    className={`press h-10 w-full rounded-full border ${bg?.hex === c.hex ? "border-ink ring-2 ring-brand-500 ring-offset-2" : "border-line"}`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className={`${chip(Boolean(bg && !bg.name))} inline-flex cursor-pointer items-center gap-2`}>
                  <span className="h-4 w-4 rounded-full border border-line" style={{ background: bg && !bg.name ? bg.hex : "conic-gradient(#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)" }} aria-hidden />
                  다른 색
                  <input
                    type="color"
                    className="sr-only"
                    value={bg?.hex ?? "#ffffff"}
                    onChange={(e) => {
                      setBg({ name: "", hex: e.target.value.toUpperCase() });
                      setPhoto(null);
                    }}
                  />
                </label>
                <button type="button" onClick={() => file.current?.click()} aria-pressed={Boolean(photo)} className={`${chip(Boolean(photo))} inline-flex items-center gap-2`}>
                  {photo && (
                    // eslint-disable-next-line @next/next/no-img-element -- 올린 사진 미리보기 (data URL)
                    <img src={photo} alt="" className="h-6 w-6 rounded object-cover" />
                  )}
                  {photo ? "사진 바꾸기" : "사진 올리기"}
                </button>
                {photo && (
                  <button type="button" onClick={() => setPhoto(null)} className="press inline-flex min-h-9 items-center rounded-btn px-1 text-sm font-semibold text-body hover:text-ink">
                    사진 빼기
                  </button>
                )}
                <input
                  ref={file}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void pickPhoto(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>
          )}

          {msg && (
            <p className="text-sm text-danger" role="alert">
              {msg}
            </p>
          )}
          {locked && buy ? (
            <Link href="/pricing" className="press inline-flex h-12 w-full items-center justify-center break-keep rounded-btn border border-line bg-white px-4 text-center text-base font-semibold text-ink hover:bg-subtle">
              {locked}
            </Link>
          ) : locked ? (
            <p className="text-sm text-muted">{locked}</p>
          ) : (
            <button type="button" onClick={run} disabled={disabled || !changed} className="press h-12 w-full rounded-btn bg-ink text-base font-semibold text-white disabled:bg-line">
              {label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
