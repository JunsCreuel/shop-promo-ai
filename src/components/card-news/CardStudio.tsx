"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { cn } from "@/lib/utils/cn";
import { PAGES_MAX, PHOTOS_MAX, usesItems, usesSub, type CardPage, type DeckStyle, type Item, type Look, type Part } from "./cardPage";
import { drawCard, loadDeckFonts } from "./composePage";
import { loadImage } from "./composeInfoCard";
import { ARROW_SOON, arrowIn, carryStory, passOn, takePassed } from "../auto-banner/agent/arrows";

/**
 * 카드뉴스 대화 화면 (2026-12-04 대표 "사용자가 에이전트랑 소통하면서 어떤 내용을 원하는지를 인지해서 결과를 나타내주는"):
 * 정해진 질문 없이 말을 주고받으면 카드가 바로 보이고, 말이나 손으로 계속 고친다. 카드는 화면이 그려서 그림 비용 0원.
 * 글 = /api/auto/cardnews talk (lib/auto/cardNewsAgent.ts). CARDS_OPEN 이 닫힌 동안 관리자만.
 */
type Photo = { src: string; thumb: string; img: HTMLImageElement; sample?: boolean };
type Msg = { who: "me" | "promo"; text: string; photos?: string[] };
type Deck = { pages: CardPage[]; style: DeckStyle };
type Aspect = "4:5" | "1:1";

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error(j.message || "잠시 후 다시 보내 주세요.");
  return j as T;
}

function shrink(img: HTMLImageElement, max: number): string {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

async function toPhoto(url: string, sample = false): Promise<Photo> {
  const raw = await loadImage(url);
  const src = shrink(raw, 1600);
  return { src, thumb: shrink(raw, 448), img: await loadImage(src), sample };
}

const photoOf = (page: CardPage, photos: Photo[]) => (page.photo ? (photos[page.photo - 1] ?? null) : null);

function Card({ page, style, aspect, photo, label }: { page: CardPage; style: DeckStyle; aspect: Aspect; photo: Photo | null; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { mood, font, colors } = style;
  useEffect(() => {
    let on = true;
    void loadDeckFonts({ mood, font }).then(() => {
      if (on && ref.current) drawCard(ref.current, page, { mood, font, colors }, { aspect, photo: photo?.img, sample: photo?.sample });
    });
    return () => {
      on = false;
    };
  }, [page, mood, font, colors, aspect, photo]);
  return <canvas ref={ref} role="img" aria-label={label} className={cn("block w-full", aspect === "4:5" ? "aspect-[4/5]" : "aspect-square")} />;
}

function Chip({ onClick, children, on }: { onClick: () => void; children: React.ReactNode; on?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("press inline-flex min-h-10 items-center rounded-full border px-4 py-2 text-left text-sm font-semibold", on ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-ink hover:border-ink")}>
      {children}
    </button>
  );
}

export default function CardStudio({ initialTopic = "" }: { initialTopic?: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ who: "promo", text: "어떤 주제로 제작을 원하시나요?" }]);
  const [chips, setChips] = useState<string[]>(["주제를 추천해 주세요"]);
  const [deck, setDeck] = useState<Deck | null>(null);
  const [looks, setLooks] = useState<Look[]>([]); // 고르라고 보여 준 첫 장들
  const [past, setPast] = useState<Deck[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [fresh, setFresh] = useState(0); // 아직 보내지 않은 사진 수
  const [aspect, setAspect] = useState<Aspect>("4:5");
  const [picked, setPicked] = useState(0);
  const saver = useSaveFiles();
  const router = useRouter();
  const [input, setInput] = useState(initialTopic);
  const [busy, setBusy] = useState<"" | "talk" | "photo" | "save">("");
  const [secs, setSecs] = useState(0);
  const [note, setNote] = useState("");
  const lastRef = useRef<HTMLDivElement>(null);
  const replyRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (msgs.length < 2) return;
    // 휴대폰: 답이 오면 답을 위로 올려 그 아래 카드까지 보이게
    const up = !busy && !window.matchMedia("(min-width: 1024px)").matches;
    (up ? replyRef : lastRef).current?.scrollIntoView({ behavior: "smooth", block: up ? "start" : "nearest" });
  }, [msgs.length, busy]);
  useEffect(() => {
    if (busy !== "talk") return;
    const t = setInterval(() => setSecs((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  /** pick = 누른 첫 장 번호 (1부터), thumb = 그 장의 작은 그림 */
  async function send(said: string, pick = 0, thumb = "") {
    const text = said.trim() || (fresh ? `사진 ${fresh}장을 올렸어요.` : "");
    if (!text || busy) return;
    const to = pick ? null : arrowIn(text);
    if (to === "promo") {
      passOn("promo", carryStory("promo", text, msgs.find((m) => m.who === "me")?.text ?? ""));
      return router.push("/create");
    }
    if (to === "blog") {
      setInput("");
      return setMsgs([...msgs, { who: "me", text }, { who: "promo", text: ARROW_SOON.blog }]);
    }
    const mine: Msg = { who: "me", text, photos: [...(thumb ? [thumb] : []), ...photos.slice(photos.length - fresh).map((p) => p.thumb)] };
    const talk = [...msgs, mine];
    setMsgs(talk);
    if (!pick) setInput("");
    setChips([]);
    setNote("");
    setSecs(0);
    setBusy("talk");
    try {
      const out = await post<{ reply: string; chips: string[]; pages: CardPage[] | null; style: DeckStyle | null; looks: Look[] | null }>("/api/auto/cardnews", {
        action: "talk",
        talk: talk.slice(-30).map(({ who, text: t }) => ({ who, text: t })),
        pages: deck?.pages ?? [],
        style: deck?.style ?? null,
        looks,
        pick,
        photos: photos.map((p) => p.thumb.slice(p.thumb.indexOf(",") + 1)),
      });
      if (out.pages && out.style) {
        if (deck) setPast((h) => [...h.slice(-9), deck]);
        setDeck({ pages: out.pages, style: out.style });
        setPicked((i) => Math.min(i, out.pages!.length - 1));
      }
      setFresh(0);
      setLooks(out.looks ?? []);
      setChips(out.chips);
      setMsgs([...talk, { who: "promo", text: out.reply }]);
    } catch (e) {
      setMsgs(msgs);
      if (!pick) setInput(said);
      setChips(chips);
      setNote(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  }

  // 다른 대화에서 이어 온 말을 바로 보낸다
  useEffect(() => {
    const text = takePassed("cards");
    if (text) window.setTimeout(() => void send(text), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면을 열 때 한 번
  }, []);

  // ── 손으로 고치기 ──
  const change = (f: (ps: CardPage[]) => CardPage[]) => setDeck((d) => (d ? { ...d, pages: f(d.pages) } : d));
  const setPage = (i: number, f: (p: CardPage) => CardPage) => change((ps) => ps.map((p, k) => (k === i ? f(p) : p)));
  const setPart = (i: number, k: number, f: (x: Part) => Part) => setPage(i, (p) => ({ ...p, parts: p.parts.map((x, n) => (n === k ? f(x) : x)) }));
  const setItem = (i: number, k: number, n: number, v: Partial<Item>) => setPart(i, k, (x) => ({ ...x, items: x.items.map((it, m) => (m === n ? { ...it, ...v } : it)) }));
  function move(dir: -1 | 1) {
    const to = picked + dir;
    change((ps) => {
      const n = [...ps];
      [n[picked], n[to]] = [n[to], n[picked]];
      return n;
    });
    setPicked(to);
  }
  function undo() {
    const last = past[past.length - 1];
    if (!last) return;
    setDeck(last);
    setPast((h) => h.slice(0, -1));
    setPicked((i) => Math.min(i, last.pages.length - 1));
  }

  async function addPhotos(files: FileList | null): Promise<number> {
    if (!files?.length) return 0;
    const room = PHOTOS_MAX - photos.length;
    const urls = [...files].slice(0, room).map((f) => URL.createObjectURL(f));
    try {
      const added = await Promise.all(urls.map((u) => toPhoto(u)));
      setPhotos((ps) => [...ps, ...added]);
      return added.length;
    } catch {
      setNote("사진을 읽지 못했어요. 다른 사진으로 올려 주세요.");
      return 0;
    } finally {
      urls.forEach((u) => URL.revokeObjectURL(u));
    }
  }
  const putPhoto = (n: number) => setPage(picked, (p) => ({ ...p, photo: n, tone: n ? "photo" : p.tone === "photo" ? "deep" : p.tone }));

  /** 분위기 사진 한 장 (약 220원) — 실제 장소 · 가게 · 제품을 말하는 장에는 없음 (scene 이 빈 글) */
  async function moodPhoto(scene: string) {
    setBusy("photo");
    setNote("");
    try {
      const j = await post<{ image: string }>("/api/admin/lab", {
        mode: "scene",
        aspect,
        prompt: `A natural, real-looking photograph for an Instagram card-news page: ${scene}. A generic scene, not a specific famous landmark, shop or brand. Framed close on the subject with a soft, shallow-focus background. No signboards, menus, packaging labels, text, letters, logos or watermarks anywhere. Soft natural light.`,
        noText: true,
      });
      const p = await toPhoto(j.image, true);
      setPhotos((ps) => [...ps, p]);
      putPhoto(photos.length + 1);
    } catch (e) {
      setNote(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  }

  async function save() {
    if (!deck) return;
    setBusy("save");
    try {
      await loadDeckFonts(deck.style);
      const files = await Promise.all(
        deck.pages.map(async (page, i) => {
          const c = document.createElement("canvas");
          const photo = photoOf(page, photos);
          drawCard(c, page, deck.style, { aspect, photo: photo?.img, sample: photo?.sample });
          const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
          return blob ? { blob, name: `카드뉴스-${String(i + 1).padStart(2, "0")}.jpg` } : null;
        }),
      );
      await saver.save(files.filter((f): f is { blob: Blob; name: string } => Boolean(f)));
    } finally {
      setBusy("");
    }
  }

  const page = deck?.pages[picked];
  const icon = "press inline-flex h-10 w-10 items-center justify-center rounded-btn border border-line bg-white text-ink hover:border-ink disabled:opacity-30";

  return (
    <div className={cn("flex min-h-[calc(100dvh-4rem-var(--tabbar))] flex-col md:min-h-full", deck ? "lg:grid lg:h-full lg:grid-cols-[minmax(360px,440px)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_auto]" : "mx-auto max-w-[760px] lg:h-full")}>
      <section aria-label="대화" className={cn("space-y-4 px-5 py-8", "flex-1 lg:overflow-y-auto")}>
        <h1 className="text-xl font-bold">카드뉴스</h1>
        {msgs.map((m, i) =>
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
            <p key={i} ref={i === msgs.length - 1 ? replyRef : undefined} className="max-w-[92%] scroll-mt-6 whitespace-pre-line text-ink">
              {m.text}
            </p>
          ),
        )}
        {busy === "talk" && <p className="text-sm text-muted tabular-nums">PROMO가 이야기를 짜고 있어요 · {secs}초</p>}
        {note && <p className="text-sm text-danger">{note}</p>}
        {!busy && looks.length > 0 && (
          <ol className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 py-1">
            {looks.map((l, i) => (
              <li key={i} className={cn("w-[44%] max-w-[230px] shrink-0 snap-start", !deck && "sm:w-[31%]")}>
                <button
                  type="button"
                  onClick={(e) => void send("이 느낌으로 만들어 줘", i + 1, e.currentTarget.querySelector("canvas")?.toDataURL("image/jpeg", 0.5))}
                  className="press block w-full overflow-hidden rounded-print outline-2 outline-offset-2 outline-transparent hover:outline-brand-500"
                >
                  <Card page={l.page} style={l.style} aspect={aspect} photo={photoOf(l.page, photos)} label={`느낌 ${i + 1}`} />
                </button>
              </li>
            ))}
          </ol>
        )}
        {!busy && chips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {chips.map((c) => (
              <Chip key={c} onClick={() => void send(c)}>
                {c}
              </Chip>
            ))}
          </div>
        )}
        <div ref={lastRef} className="scroll-mb-40 lg:scroll-mb-4" />
      </section>

      {deck && page && (
        <section aria-label="카드" className="space-y-5 bg-subtle px-5 py-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:overflow-y-auto lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex gap-2">
              {(["4:5", "1:1"] as const).map((a) => (
                <Chip key={a} on={aspect === a} onClick={() => setAspect(a)}>
                  {a}
                </Chip>
              ))}
              {past.length > 0 && <Chip onClick={undo}>되돌리기</Chip>}
            </div>
            <Button onClick={() => void save()} loading={busy === "save"} disabled={Boolean(busy)}>
              다운로드
            </Button>
          </div>
          {saver.retry && <div className="flex justify-end">{saver.retry}</div>}
          <ol className="-mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 py-2 lg:-mx-8 lg:scroll-px-8 lg:px-8">
            {deck.pages.map((p, i) => (
              <li key={i} className="w-[72%] max-w-[320px] shrink-0 snap-start">
                <button type="button" onClick={() => setPicked(i)} aria-pressed={i === picked} className={cn("block w-full overflow-hidden rounded-print text-left outline-2 outline-offset-2", i === picked ? "outline-brand-500" : "outline-transparent")}>
                  <Card page={p} style={deck.style} aspect={aspect} photo={photoOf(p, photos)} label={`${i + 1}장`} />
                </button>
              </li>
            ))}
          </ol>

          <div className="space-y-4 rounded-panel border border-line bg-white p-4 lg:max-w-[680px]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold tabular-nums">
                {picked + 1} / {deck.pages.length}
              </h2>
              <div className="flex gap-1">
                <button type="button" className={icon} aria-label="앞으로 옮기기" disabled={picked === 0} onClick={() => move(-1)}>
                  ←
                </button>
                <button type="button" className={icon} aria-label="뒤로 옮기기" disabled={picked === deck.pages.length - 1} onClick={() => move(1)}>
                  →
                </button>
                <button type="button" className={icon} aria-label="장 복사" disabled={deck.pages.length >= PAGES_MAX} onClick={() => change((ps) => [...ps.slice(0, picked + 1), page, ...ps.slice(picked + 1)])}>
                  +
                </button>
                <button
                  type="button"
                  className={icon}
                  aria-label="장 삭제"
                  disabled={deck.pages.length <= 1}
                  onClick={() => {
                    change((ps) => ps.filter((_, i) => i !== picked));
                    setPicked((i) => Math.max(0, Math.min(i, deck.pages.length - 2)));
                  }}
                >
                  ✕
                </button>
              </div>
            </div>

            {page.parts.map((x, k) => (
              <div key={k} className="flex items-start gap-2">
                <div className="min-w-0 flex-1 space-y-2">
                  {!usesItems(x.kind) && <Textarea rows={Math.max(1, x.text.split("\n").length)} value={x.text} aria-label={`글 ${k + 1}`} onChange={(e) => setPart(picked, k, (v) => ({ ...v, text: e.target.value }))} />}
                  {usesSub(x.kind) && x.kind !== "title" && <Input value={x.sub} aria-label={`글 ${k + 1} 덧붙임`} onChange={(e) => setPart(picked, k, (v) => ({ ...v, sub: e.target.value }))} />}
                  {x.items.map((it, n) => (
                    <div key={n} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2">
                      <Input value={it.a} aria-label={`${n + 1}번째 앞 글`} onChange={(e) => setItem(picked, k, n, { a: e.target.value })} />
                      <Input value={it.b} aria-label={`${n + 1}번째 뒤 글`} onChange={(e) => setItem(picked, k, n, { b: e.target.value })} />
                      <button type="button" className={icon} aria-label={`${n + 1}번째 줄 삭제`} disabled={x.items.length <= (x.kind === "pair" ? 2 : 1)} onClick={() => setPart(picked, k, (v) => ({ ...v, items: v.items.filter((_, m) => m !== n) }))}>
                        ✕
                      </button>
                    </div>
                  ))}
                  {usesItems(x.kind) && x.kind !== "pair" && x.items.length < 6 && (
                    <Button variant="ghost" size="sm" onClick={() => setPart(picked, k, (v) => ({ ...v, items: [...v.items, { a: v.kind === "chat" ? "나" : "새 줄", b: v.kind === "chat" ? "새 말" : "" }] }))}>
                      + 줄 추가
                    </Button>
                  )}
                </div>
                {page.parts.length > 1 && !usesItems(x.kind) && (
                  <button type="button" className={icon} aria-label={`글 ${k + 1} 삭제`} onClick={() => setPage(picked, (p) => ({ ...p, parts: p.parts.filter((_, n) => n !== k) }))}>
                    ✕
                  </button>
                )}
              </div>
            ))}

            <div className="flex flex-wrap items-center gap-2">
              {photos.map((ph, n) => (
                <button key={n} type="button" aria-label={`사진 ${n + 1}`} aria-pressed={page.photo === n + 1} onClick={() => putPhoto(n + 1)} className={cn("press h-14 w-14 overflow-hidden rounded-btn border-2", page.photo === n + 1 ? "border-brand-500" : "border-transparent")}>
                  <img src={ph.thumb} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
              {photos.length < PHOTOS_MAX && (
                <label className="press inline-flex h-10 cursor-pointer items-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink">
                  사진 넣기
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={async (e) => {
                      const at = photos.length + 1;
                      if (await addPhotos(e.target.files)) putPhoto(at);
                    }}
                  />
                </label>
              )}
              {page.photo > 0 && (
                <>
                  <Chip on={page.photoAs === "full"} onClick={() => setPage(picked, (p) => ({ ...p, tone: "photo", photoAs: "full" }))}>
                    사진 가득
                  </Chip>
                  <Chip on={page.photoAs === "half"} onClick={() => setPage(picked, (p) => ({ ...p, photoAs: "half" }))}>
                    사진 반
                  </Chip>
                  <Chip onClick={() => putPhoto(0)}>사진 빼기</Chip>
                </>
              )}
              {page.photo === 0 && page.scene && photos.length < PHOTOS_MAX && (
                <Button variant="secondary" size="sm" loading={busy === "photo"} disabled={Boolean(busy)} onClick={() => void moodPhoto(page.scene)}>
                  분위기 사진 만들기
                </Button>
              )}
            </div>
          </div>
        </section>
      )}

      <form
        className="sticky bottom-(--tabbar) z-10 border-t border-line bg-white px-5 py-3 lg:static lg:col-start-1 lg:row-start-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        {fresh > 0 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {photos.slice(photos.length - fresh).map((p, i) => (
              <img key={i} src={p.thumb} alt="" className="h-12 w-12 rounded-btn object-cover" />
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <label className={cn("press inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-btn border border-line text-xl text-ink hover:border-ink", (photos.length >= PHOTOS_MAX || busy) && "pointer-events-none opacity-40")} title="사진 올리기">
            <span aria-hidden>+</span>
            <span className="sr-only">사진 올리기</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={async (e) => {
                const n = await addPhotos(e.target.files);
                setFresh((f) => f + n);
              }}
            />
          </label>
          <Textarea
            rows={Math.min(5, Math.max(1, input.split("\n").length, Math.ceil(input.length / 34)))}
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, 1500))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
            placeholder={deck ? "예) 3번 장을 더 솔직하게" : "예) 니트 세 벌 줄여 먹고 알게 된 것들을 나누고 싶어"}
            aria-label="PROMO에게 말하기"
            className="min-w-0 flex-1"
          />
          <Button type="submit" variant={deck ? "secondary" : "primary"} className="h-12" disabled={(!input.trim() && !fresh) || Boolean(busy)}>
            보내기
          </Button>
        </div>
      </form>
    </div>
  );
}
