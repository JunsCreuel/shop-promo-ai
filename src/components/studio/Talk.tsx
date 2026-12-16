"use client";

import { useEffect, useRef, useState } from "react";
import { takePassed, takePassedPhotos, type Arrow } from "@/components/auto-banner/agent/arrows";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils/cn";

/** 대화로 만드는 화면(카드뉴스 · 블로그)이 같이 쓰는 말풍선 · 입력창 · 사진 올리기 */
/** photos = 말풍선에 보일 작은 그림, pics = 그중 올린 사진의 번호 (1부터, 내 디자인에 둘 때) */
export type Msg = { who: "me" | "promo"; text: string; photos?: string[]; pics?: number[] };

/** 아직 보내지 않은 사진들의 번호 (1부터) */
export const freshPics = (count: number, fresh: number) => Array.from({ length: fresh }, (_, i) => count - fresh + i + 1);
/** src = 긴 변 1600 (화면 · 다운로드), thumb = 긴 변 448 (글 AI 가 보는 것), sample = 만든 분위기 사진 */
export type Photo = { src: string; thumb: string; img: HTMLImageElement; sample?: boolean };

export async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error(j.message || "잠시 후 다시 보내 주세요.");
  return j as T;
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => no(new Error("사진을 읽지 못했어요."));
    img.src = src;
  });

export function shrink(img: HTMLImageElement | HTMLCanvasElement, max: number): string {
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

export async function toPhoto(url: string, sample = false): Promise<Photo> {
  const raw = await loadImage(url);
  const src = shrink(raw, 1600);
  return { src, thumb: shrink(raw, 448), img: await loadImage(src), sample };
}

/** 저장해 둔 사진 (주소를 그대로 둔다) */
export async function openPhoto(src: string, sample?: boolean): Promise<Photo> {
  const img = await loadImage(src);
  return { src, thumb: shrink(img, 448), img, sample };
}

/** 글자 없는 분위기 사진 한 장 (약 220원, 관리자 시험 화면의 장면 그리기) */
export async function moodPhoto(scene: string, aspect: "4:5" | "1:1" | "4:3", use: string): Promise<Photo> {
  const j = await post<{ image: string }>("/api/admin/lab", {
    mode: "scene",
    aspect,
    prompt: `A natural, real-looking photograph for ${use}: ${scene}. A generic scene, not a specific famous landmark, shop or brand. Framed close on the subject with a soft, shallow-focus background. No signboards, menus, packaging labels, text, letters, logos or watermarks anywhere. Soft natural light.`,
    noText: true,
  });
  return toPhoto(j.image, true);
}

/** 올린 사진 목록. fresh = 아직 보내지 않은 수 */
export function usePhotos(max: number, onError: (note: string) => void) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [fresh, setFresh] = useState(0);
  async function add(files: FileList | null): Promise<number> {
    if (!files?.length) return 0;
    const urls = [...files].slice(0, max - photos.length).map((f) => URL.createObjectURL(f));
    try {
      const added = await Promise.all(urls.map((u) => toPhoto(u)));
      setPhotos((ps) => [...ps, ...added]);
      return added.length;
    } catch {
      onError("사진을 읽지 못했어요. 다른 사진으로 올려 주세요.");
      return 0;
    } finally {
      urls.forEach((u) => URL.revokeObjectURL(u));
    }
  }
  return { photos, setPhotos, fresh, setFresh, add, full: photos.length >= max };
}

/** 다른 대화나 프로그램에서 이어 온 말과 사진을 받아 바로 보낸다 */
export function usePassed(to: Arrow, max: number, set: { photos: (p: Photo[]) => void; fresh: (n: number) => void; note: (t: string) => void }, send: (text: string) => Promise<void>) {
  const [text, setText] = useState("");
  useEffect(() => {
    const urls = takePassedPhotos(to).slice(0, max);
    const said = takePassed(to);
    if (!said) return;
    void Promise.all(urls.map((u) => toPhoto(u).catch(() => null))).then((all) => {
      const got = all.filter((p): p is Photo => p !== null);
      if (got.length) set.photos(got);
      set.fresh(got.length);
      if (got.length < urls.length) set.note(`사진 ${urls.length - got.length}장을 읽지 못했어요. 다른 사진으로 올려 주세요.`);
      setText(said);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면을 열 때 한 번
  }, []);
  // 사진이 화면에 들어간 다음에 보낸다 (먼저 보내면 사진 없이 감)
  useEffect(() => {
    if (text) window.setTimeout(() => void send(text), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 이어 온 말은 한 번만
  }, [text]);
}

export function Chip({ onClick, children, on }: { onClick: () => void; children: React.ReactNode; on?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("press inline-flex min-h-10 items-center rounded-full border px-4 py-2 text-left text-sm font-semibold", on ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-ink hover:border-ink")}>
      {children}
    </button>
  );
}

/** 주고받은 말. children = 마지막 답 아래에 보일 것 (첫 장 고르기 같은) */
export function TalkLog(p: { title: string; onNew: (() => void) | null; msgs: Msg[]; waiting: string; busy: boolean; note: string; chips: string[]; onChip: (text: string) => void; children?: React.ReactNode }) {
  const [secs, setSecs] = useState(0);
  const lastRef = useRef<HTMLDivElement>(null);
  const replyRef = useRef<HTMLParagraphElement>(null);
  const { busy, waiting } = p;
  const answered = p.msgs[p.msgs.length - 1]?.who === "promo";
  useEffect(() => {
    if (p.msgs.length < 2) return;
    // 휴대폰: 답이 오면 답을 위로 올려 그 아래 결과까지 보이게
    const up = answered && !window.matchMedia("(min-width: 1024px)").matches;
    (up ? replyRef : lastRef).current?.scrollIntoView({ behavior: "smooth", block: up ? "start" : "nearest" });
  }, [p.msgs.length, answered]);
  useEffect(() => {
    if (!waiting) return;
    const from = Date.now();
    const t = setInterval(() => setSecs(Math.floor((Date.now() - from) / 1000)), 1000);
    return () => {
      clearInterval(t);
      setSecs(0);
    };
  }, [waiting]);
  return (
    <section aria-label="대화" className="flex-1 space-y-4 px-5 py-8 lg:overflow-y-auto">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{p.title}</h1>
        {p.onNew && !busy && (
          <button type="button" onClick={p.onNew} className="press -mr-2 inline-flex h-11 items-center rounded-btn px-2 text-sm font-semibold text-body hover:bg-subtle hover:text-ink">
            새로 만들기
          </button>
        )}
      </div>
      {p.msgs.map((m, i) =>
        m.who === "me" ? (
          <div key={i} className="ml-auto w-fit max-w-[85%] space-y-2 rounded-card border border-brand-100 bg-brand-50 px-4 py-3 text-ink">
            {Boolean(m.photos?.length) && (
              <div className="flex flex-wrap gap-1">
                {m.photos!.map((src, k) => (
                  <img key={k} src={src} alt="" className="h-14 w-14 rounded-btn object-cover" />
                ))}
              </div>
            )}
            <p className="whitespace-pre-line">{m.text}</p>
          </div>
        ) : (
          <p key={i} ref={i === p.msgs.length - 1 ? replyRef : undefined} className="max-w-[92%] scroll-mt-6 whitespace-pre-line text-ink">
            {m.text}
          </p>
        ),
      )}
      {waiting && (
        <p className="text-sm text-muted tabular-nums">
          {waiting} · {secs}초
        </p>
      )}
      {p.note && <p className="text-sm text-danger">{p.note}</p>}
      {p.children}
      {!busy && p.chips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {p.chips.map((c) => (
            <Chip key={c} onClick={() => p.onChip(c)}>
              {c}
            </Chip>
          ))}
        </div>
      )}
      <div ref={lastRef} className="scroll-mb-40 lg:scroll-mb-4" />
    </section>
  );
}

/** 바닥 입력창: + 사진 · 글 · 보내기 */
export function TalkForm(p: { value: string; onChange: (v: string) => void; onSend: () => void; placeholder: string; pending: Photo[]; canAdd: boolean; onFiles: (files: FileList | null) => void; busy: boolean; primary: boolean }) {
  return (
    <form
      className="sticky bottom-(--tabbar) z-10 border-t border-line bg-white px-5 py-3 lg:static lg:col-start-1 lg:row-start-2"
      onSubmit={(e) => {
        e.preventDefault();
        p.onSend();
      }}
    >
      {p.pending.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {p.pending.map((x, i) => (
            <img key={i} src={x.thumb} alt="" className="h-12 w-12 rounded-btn object-cover" />
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <label className={cn("press inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-btn border border-line text-xl text-ink hover:border-ink", (!p.canAdd || p.busy) && "pointer-events-none opacity-40")} title="사진 올리기">
          <span aria-hidden>+</span>
          <span className="sr-only">사진 올리기</span>
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => p.onFiles(e.target.files)} />
        </label>
        <Textarea
          rows={Math.min(5, Math.max(1, p.value.split("\n").length, Math.ceil(p.value.length / 34)))}
          value={p.value}
          onChange={(e) => p.onChange(e.target.value.slice(0, 1500))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              p.onSend();
            }
          }}
          placeholder={p.placeholder}
          aria-label="PROMO에게 말하기"
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant={p.primary ? "primary" : "secondary"} className="h-12" disabled={(!p.value.trim() && !p.pending.length) || p.busy}>
          보내기
        </Button>
      </div>
    </form>
  );
}
