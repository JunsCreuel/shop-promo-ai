"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { useSaveFiles } from "@/components/ui/saveFiles";
import {
  Chip,
  TalkForm,
  TalkLog,
  moodPhoto,
  post,
  shrink,
  freshPics,
  usePhotos,
  type Msg,
  type Photo,
} from "@/components/studio/Talk";
import type { Opened } from "@/components/studio/made";
import { useKeep } from "@/components/studio/useKeep";
import { cn } from "@/lib/utils/cn";
import {
  PAGES_MAX,
  PHOTOS_MAX,
  posterPoints,
  usesItems,
  usesSub,
  type CardPage,
  type DeckStyle,
  type Item,
  type Look,
  type Part,
} from "./cardPage";
import { drawCard, loadDeckFonts } from "./composePage";
import { arrowIn, carryStory, passOn, takePassed } from "../auto-banner/agent/arrows";

/**
 * 카드뉴스 대화 화면 (2026-12-04 대표 "사용자가 에이전트랑 소통하면서 어떤 내용을 원하는지를 인지해서 결과를 나타내주는"):
 * 정해진 질문 없이 말을 주고받으면 카드가 바로 보이고, 말이나 손으로 계속 고친다. 카드는 화면이 그려서 그림 비용 0원.
 * 글 = /api/auto/cardnews talk (lib/auto/cardNewsAgent.ts). 분위기 사진 만들기(한 장 약 220원)는 관리자만.
 */
type Deck = { pages: CardPage[]; style: DeckStyle };
type Aspect = "4:5" | "1:1";
/** 저장하는 것. looks = 고르라고 보여 준 첫 장들 */
export type CardsMade = { deck: Deck | null; looks: Look[]; aspect: Aspect };

const photoOf = (page: CardPage, photos: Photo[]) =>
  page.photo ? (photos[page.photo - 1] ?? null) : null;

function Card({
  page,
  style,
  aspect,
  photo,
  label,
  index = 0,
  total = 0,
}: {
  page: CardPage;
  style: DeckStyle;
  aspect: Aspect;
  photo: Photo | null;
  label: string;
  index?: number;
  total?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { mood, font, frame, colors } = style;
  useEffect(() => {
    let on = true;
    void loadDeckFonts({ mood, font }).then(() => {
      if (on && ref.current)
        drawCard(
          ref.current,
          page,
          { mood, font, frame, colors },
          { aspect, photo: photo?.img, sample: photo?.sample, index, total },
        );
    });
    return () => {
      on = false;
    };
  }, [page, mood, font, frame, colors, aspect, photo, index, total]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className={cn("block w-full", aspect === "4:5" ? "aspect-[4/5]" : "aspect-square")}
    />
  );
}

export default function CardStudio({
  owner,
  opened = null,
  initialTopic = "",
  canDraw = false,
}: {
  owner: string;
  opened?: Opened<CardsMade> | null;
  initialTopic?: string;
  canDraw?: boolean;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([
    { who: "promo", text: "어떤 주제로 제작을 원하시나요?" },
  ]);
  const [chips, setChips] = useState<string[]>(["주제 추천받기"]);
  const [deck, setDeck] = useState<Deck | null>(null);
  const [looks, setLooks] = useState<Look[]>([]);
  const [past, setPast] = useState<Deck[]>([]);
  const [note, setNote] = useState("");
  const {
    photos,
    setPhotos,
    fresh,
    setFresh,
    add: addPhotos,
    full,
  } = usePhotos(PHOTOS_MAX, setNote);
  const story = useRef(""); // 첫 카드가 나오기까지 사용자가 한 말 (다른 대화로 이어 갈 때)
  const [aspect, setAspect] = useState<Aspect>("4:5");
  const [picked, setPicked] = useState(0);
  const saver = useSaveFiles();
  const router = useRouter();
  const [input, setInput] = useState(initialTopic);
  const [busy, setBusy] = useState<"" | "talk" | "photo" | "save">("");

  async function paint({ pages, style }: Deck, i: number) {
    await loadDeckFonts(style);
    const c = document.createElement("canvas");
    const photo = photoOf(pages[i], photos);
    drawCard(c, pages[i], style, {
      aspect,
      photo: photo?.img,
      sample: photo?.sample,
      index: i,
      total: pages.length,
    });
    return c;
  }
  const made = useMemo<CardsMade>(() => ({ deck, looks, aspect }), [deck, looks, aspect]);
  const startOver = useKeep<CardsMade>({
    kind: "cards",
    owner,
    opened,
    asked: Boolean(initialTopic),
    now: { msgs, chips, made, photos },
    story,
    cover: async () => {
      if (!deck) return null;
      const [{ parts }] = deck.pages;
      const title = (parts.find((x) => x.kind === "title") ?? parts[0])?.text
        .replace(/\s+/g, " ")
        .slice(0, 60);
      return { title: title || "카드뉴스", thumb: shrink(await paint(deck, 0), 360) };
    },
    open: (w, unsent) => {
      setMsgs(w.msgs);
      setChips(w.chips);
      setPhotos(w.photos);
      setDeck(w.made.deck);
      setLooks(w.made.looks);
      setAspect(w.made.aspect);
      if (!unsent || w.made.looks.length) return;
      setInput(unsent.text);
      setFresh(unsent.photos?.length ?? 0);
    },
  });

  /** pick = 누른 첫 장 번호 (1부터), thumb = 그 장의 작은 그림 */
  async function send(said: string, pick = 0, thumb = "") {
    const text = said.trim() || (fresh ? `사진 ${fresh}장을 올렸어요.` : "");
    if (!text || busy) return;
    const to = pick ? null : arrowIn(text);
    if (to === "promo" || to === "blog") {
      passOn(
        to,
        carryStory(
          to,
          text,
          story.current || (msgs.find((m) => m.who === "me")?.text ?? ""),
          posterPoints(deck?.pages ?? []),
        ),
      );
      return router.push(to === "blog" ? "/create/blog" : "/create");
    }
    const mine: Msg = {
      who: "me",
      text,
      photos: [
        ...(thumb ? [thumb] : []),
        ...photos.slice(photos.length - fresh).map((p) => p.thumb),
      ],
      pics: freshPics(photos.length, fresh),
    };
    const talk = [...msgs, mine];
    setMsgs(talk);
    if (!pick) setInput("");
    setChips([]);
    setNote("");
    setBusy("talk");
    try {
      const out = await post<{
        reply: string;
        chips: string[];
        pages: CardPage[] | null;
        style: DeckStyle | null;
        looks: Look[] | null;
      }>("/api/auto/cardnews", {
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
      if (!story.current && (out.looks || out.pages))
        story.current = talk.flatMap((m) => (m.who === "me" ? [m.text] : [])).join("\n");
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
  const change = (f: (ps: CardPage[]) => CardPage[]) =>
    setDeck((d) => (d ? { ...d, pages: f(d.pages) } : d));
  const setPage = (i: number, f: (p: CardPage) => CardPage) =>
    change((ps) => ps.map((p, k) => (k === i ? f(p) : p)));
  const setPart = (i: number, k: number, f: (x: Part) => Part) =>
    setPage(i, (p) => ({ ...p, parts: p.parts.map((x, n) => (n === k ? f(x) : x)) }));
  const setItem = (i: number, k: number, n: number, v: Partial<Item>) =>
    setPart(i, k, (x) => ({
      ...x,
      items: x.items.map((it, m) => (m === n ? { ...it, ...v } : it)),
    }));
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

  const putPhoto = (n: number) =>
    setPage(picked, (p) => ({
      ...p,
      photo: n,
      tone: n ? "photo" : p.tone === "photo" ? "deep" : p.tone,
    }));

  /** 분위기 사진 한 장 (약 220원) — 실제 장소 · 가게 · 제품을 말하는 장에는 없음 (scene 이 빈 글) */
  async function drawPhoto(scene: string) {
    setBusy("photo");
    setNote("");
    try {
      const p = await moodPhoto(scene, aspect, "an Instagram card-news page");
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
      const files = await Promise.all(
        deck.pages.map(async (_, i) => {
          const c = await paint(deck, i);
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
  const icon =
    "press inline-flex h-10 w-10 items-center justify-center rounded-btn border border-line bg-white text-ink hover:border-ink disabled:opacity-30";

  return (
    <div
      className={cn(
        "flex min-h-[calc(100dvh-4rem-var(--tabbar))] flex-col md:min-h-full",
        deck
          ? "lg:grid lg:h-full lg:grid-cols-[minmax(360px,440px)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_auto]"
          : "mx-auto max-w-[760px] lg:h-full",
      )}
    >
      <TalkLog
        title="카드뉴스"
        onNew={deck || msgs.length > 1 ? () => void startOver() : null}
        msgs={msgs}
        waiting={busy === "talk" ? "PROMO가 카드뉴스를 구성하고 있어요" : ""}
        busy={Boolean(busy)}
        note={note}
        chips={chips}
        onChip={(c) => void send(c)}
      >
        {!busy && looks.length > 0 && (
          <ol className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 py-1">
            {looks.map((l, i) => (
              <li
                key={i}
                className={cn("w-[44%] max-w-[230px] shrink-0 snap-start", !deck && "sm:w-[31%]")}
              >
                <button
                  type="button"
                  onClick={(e) =>
                    void send(
                      "이 시안으로 제작해 주세요",
                      i + 1,
                      e.currentTarget.querySelector("canvas")?.toDataURL("image/jpeg", 0.5),
                    )
                  }
                  className="press block w-full overflow-hidden rounded-print outline-2 outline-offset-2 outline-transparent hover:outline-brand-500"
                >
                  <Card
                    page={l.page}
                    style={l.style}
                    aspect={aspect}
                    photo={photoOf(l.page, photos)}
                    label={`시안 ${i + 1}`}
                  />
                </button>
              </li>
            ))}
          </ol>
        )}
      </TalkLog>

      {deck && page && (
        <section
          aria-label="카드"
          className="space-y-5 bg-subtle px-5 py-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:overflow-y-auto lg:px-8"
        >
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
                <button
                  type="button"
                  onClick={() => setPicked(i)}
                  aria-pressed={i === picked}
                  className={cn(
                    "block w-full overflow-hidden rounded-print text-left outline-2 outline-offset-2",
                    i === picked ? "outline-brand-500" : "outline-transparent",
                  )}
                >
                  <Card
                    page={p}
                    style={deck.style}
                    aspect={aspect}
                    photo={photoOf(p, photos)}
                    label={`${i + 1}장`}
                    index={i}
                    total={deck.pages.length}
                  />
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
                <button
                  type="button"
                  className={icon}
                  aria-label="앞으로 옮기기"
                  disabled={picked === 0}
                  onClick={() => move(-1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  className={icon}
                  aria-label="뒤로 옮기기"
                  disabled={picked === deck.pages.length - 1}
                  onClick={() => move(1)}
                >
                  →
                </button>
                <button
                  type="button"
                  className={icon}
                  aria-label="장 복사"
                  disabled={deck.pages.length >= PAGES_MAX}
                  onClick={() =>
                    change((ps) => [...ps.slice(0, picked + 1), page, ...ps.slice(picked + 1)])
                  }
                >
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
                  {!usesItems(x.kind) && (
                    <Textarea
                      rows={Math.max(1, x.text.split("\n").length)}
                      value={x.text}
                      aria-label={`글 ${k + 1}`}
                      onChange={(e) => setPart(picked, k, (v) => ({ ...v, text: e.target.value }))}
                    />
                  )}
                  {usesSub(x.kind) && x.kind !== "title" && (
                    <Input
                      value={x.sub}
                      aria-label={`글 ${k + 1} 덧붙임`}
                      onChange={(e) => setPart(picked, k, (v) => ({ ...v, sub: e.target.value }))}
                    />
                  )}
                  {x.items.map((it, n) => (
                    <div
                      key={n}
                      className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] gap-2"
                    >
                      <Input
                        value={it.a}
                        aria-label={`${n + 1}번째 앞 글`}
                        onChange={(e) => setItem(picked, k, n, { a: e.target.value })}
                      />
                      <Input
                        value={it.b}
                        aria-label={`${n + 1}번째 뒤 글`}
                        onChange={(e) => setItem(picked, k, n, { b: e.target.value })}
                      />
                      <button
                        type="button"
                        className={icon}
                        aria-label={`${n + 1}번째 줄 삭제`}
                        disabled={x.items.length <= (x.kind === "pair" ? 2 : 1)}
                        onClick={() =>
                          setPart(picked, k, (v) => ({
                            ...v,
                            items: v.items.filter((_, m) => m !== n),
                          }))
                        }
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  {usesItems(x.kind) && x.kind !== "pair" && x.items.length < 6 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setPart(picked, k, (v) => ({
                          ...v,
                          items: [
                            ...v.items,
                            {
                              a: v.kind === "chat" ? "나" : "새 줄",
                              b: v.kind === "chat" ? "새 말" : "",
                            },
                          ],
                        }))
                      }
                    >
                      + 줄 추가
                    </Button>
                  )}
                </div>
                {page.parts.length > 1 && !usesItems(x.kind) && (
                  <button
                    type="button"
                    className={icon}
                    aria-label={`글 ${k + 1} 삭제`}
                    onClick={() =>
                      setPage(picked, (p) => ({ ...p, parts: p.parts.filter((_, n) => n !== k) }))
                    }
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}

            <div className="flex flex-wrap items-center gap-2">
              {photos.map((ph, n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`사진 ${n + 1}`}
                  aria-pressed={page.photo === n + 1}
                  onClick={() => putPhoto(n + 1)}
                  className={cn(
                    "press h-14 w-14 overflow-hidden rounded-btn border-2",
                    page.photo === n + 1 ? "border-brand-500" : "border-transparent",
                  )}
                >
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
                  <Chip
                    on={page.photoAs === "full"}
                    onClick={() =>
                      setPage(picked, (p) => ({ ...p, tone: "photo", photoAs: "full" }))
                    }
                  >
                    사진 가득
                  </Chip>
                  <Chip
                    on={page.photoAs === "half"}
                    onClick={() => setPage(picked, (p) => ({ ...p, photoAs: "half" }))}
                  >
                    사진 반
                  </Chip>
                  <Chip
                    on={page.photoAs === "inset"}
                    onClick={() => setPage(picked, (p) => ({ ...p, photoAs: "inset" }))}
                  >
                    사진 액자
                  </Chip>
                  <Chip onClick={() => putPhoto(0)}>사진 빼기</Chip>
                </>
              )}
              {canDraw && page.photo === 0 && page.scene && photos.length < PHOTOS_MAX && (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={busy === "photo"}
                  disabled={Boolean(busy)}
                  onClick={() => void drawPhoto(page.scene)}
                >
                  분위기 사진 만들기
                </Button>
              )}
            </div>
          </div>
        </section>
      )}

      <TalkForm
        value={input}
        onChange={setInput}
        onSend={() => void send(input)}
        placeholder={
          deck ? "예) 3번 장 문구를 더 간결하게" : "예) 겨울 니트 세탁 실패 경험과 관리법"
        }
        pending={photos.slice(photos.length - fresh)}
        canAdd={!full}
        onFiles={async (files) => {
          const n = await addPhotos(files);
          setFresh((f) => f + n);
        }}
        busy={Boolean(busy)}
        primary={!deck}
      />
    </div>
  );
}
