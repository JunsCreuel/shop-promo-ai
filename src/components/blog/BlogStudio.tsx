"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils/cn";
import { Chip, TalkForm, TalkLog, moodPhoto, post, toPhoto, freshPics, usePhotos, type Msg, type Photo } from "@/components/studio/Talk";
import type { Opened } from "@/components/studio/made";
import { useKeep } from "@/components/studio/useKeep";
import { arrowIn, carryStory, passOn, takePassed } from "@/components/auto-banner/agent/arrows";
import { BLOG_PHOTOS_MAX, copyOf, photoOrder, posterPoints, type Block, type Post } from "./blogPost";

/**
 * 블로그 대화 화면 (2026-12-04 대표 "에이전트 1번 화살표 카드뉴스 2번 화살표 블로그 3번 화살표 포스터" · "블로그 글 자동작성부터 사진 자동생성까지 한 번에 묶어서"):
 * 말을 주고받으면 사진 자리까지 짠 글이 옆에 보이고, 말이나 손으로 계속 고친다. 글 = /api/auto/blog-talk (lib/auto/blogAgent.ts).
 * 만드는 사진은 정보 글에만, 부탁했거나 버튼을 눌렀을 때만 (한 장 약 220원). BLOG_OPEN 이 닫힌 동안 관리자만.
 */

/** 만든 사진에는 "예시 이미지"를 적는다 (카드뉴스와 같게) */
async function markSample(p: Photo): Promise<Photo> {
  const c = document.createElement("canvas");
  c.width = p.img.naturalWidth;
  c.height = p.img.naturalHeight;
  const g = c.getContext("2d")!;
  g.drawImage(p.img, 0, 0);
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.shadowColor = "rgba(0,0,0,0.5)";
  g.shadowBlur = c.width / 200;
  g.font = `500 ${Math.round(c.width / 50)}px "Pretendard Variable", Pretendard, sans-serif`;
  g.textAlign = "right";
  g.fillText("예시 이미지", c.width * 0.975, c.width * 0.045);
  return toPhoto(c.toDataURL("image/jpeg", 0.92), true);
}

/** 눌러서 바로 고치는 글 */
function Editable({ value, label, className, onSave }: { value: string; label: string; className?: string; onSave: (v: string) => void }) {
  return (
    <div
      role="textbox"
      aria-multiline
      aria-label={label}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      onBlur={(e) => {
        const v = e.currentTarget.innerText.replace(/\n{3,}/g, "\n\n").trim();
        if (v !== value) onSave(v);
      }}
      className={cn("-mx-2 rounded-btn px-2 whitespace-pre-line outline-none hover:bg-subtle focus:bg-subtle", className)}
    >
      {value}
    </div>
  );
}

export default function BlogStudio({ owner, opened = null, initialTopic = "" }: { owner: string; opened?: Opened<Post | null> | null; initialTopic?: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ who: "promo", text: "어떤 주제로 제작을 원하시나요?" }]);
  const [chips, setChips] = useState<string[]>(["주제 추천받기"]);
  const [now, setNow] = useState<Post | null>(null);
  const [past, setPast] = useState<Post[]>([]);
  const [note, setNote] = useState("");
  const { photos, setPhotos, fresh, setFresh, add, full } = usePhotos(BLOG_PHOTOS_MAX, setNote);
  const [input, setInput] = useState(initialTopic);
  const [busy, setBusy] = useState<"" | "talk" | "photo">("");
  const [copied, setCopied] = useState("");
  /** 문단 하나를 줄인 것: 바꾸기 전에 전과 후를 나란히 보인다 */
  const [short, setShort] = useState<{ from: string; to: string } | null>(null);
  const story = useRef(""); // 첫 글이 나오기까지 사용자가 한 말 (다른 대화로 이어 갈 때)
  const saver = useSaveFiles();
  const router = useRouter();
  const startOver = useKeep<Post | null>({
    kind: "blog",
    owner,
    opened,
    asked: Boolean(initialTopic),
    now: { msgs, chips, made: now, photos },
    story,
    cover: async () => now && { title: now.titles[0].slice(0, 60), thumb: photos[(now.blocks.find((b) => b.photo)?.photo ?? 0) - 1]?.thumb },
    open: (w, unsent) => {
      setMsgs(w.msgs);
      setChips(w.chips);
      setPhotos(w.photos);
      setNow(w.made);
      if (!unsent) return;
      setInput(unsent.text);
      setFresh(unsent.photos?.length ?? 0);
    },
  });

  async function send(said: string) {
    const text = said.trim() || (fresh ? `사진 ${fresh}장을 올렸어요.` : "");
    if (!text || busy) return;
    const to = arrowIn(text);
    if (to && to !== "blog") {
      passOn(to, carryStory(to, text, story.current || (msgs.find((m) => m.who === "me")?.text ?? ""), now ? posterPoints(now) : []));
      return router.push(to === "cards" ? "/create/cards" : "/create");
    }
    const talk: Msg[] = [...msgs, { who: "me", text, photos: photos.slice(photos.length - fresh).map((p) => p.thumb), pics: freshPics(photos.length, fresh) }];
    setMsgs(talk);
    setInput("");
    setChips([]);
    setNote("");
    setBusy("talk");
    try {
      const out = await post<{ reply: string; chips: string[]; post: Post | null; draw: boolean }>("/api/auto/blog-talk", {
        talk: talk.slice(-30).map(({ who, text: t }) => ({ who, text: t })),
        post: now,
        photos: photos.map((p) => p.thumb.slice(p.thumb.indexOf(",") + 1)),
      });
      setFresh(0);
      setChips(out.chips);
      setMsgs([...talk, { who: "promo", text: out.reply }]);
      if (!out.post) return;
      if (now) setPast((h) => [...h.slice(-9), now]);
      story.current ||= talk.flatMap((m) => (m.who === "me" ? [m.text] : [])).join("\n");
      setNow({ ...out.post, memo: now?.memo });
      setShort(null);
      if (out.draw) await draw(out.post);
    } catch (e) {
      setMsgs(msgs);
      setInput(said);
      setChips(chips);
      setNote(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  }

  // 다른 대화에서 이어 온 말을 바로 보낸다
  useEffect(() => {
    const text = takePassed("blog");
    if (text) window.setTimeout(() => void send(text), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면을 열 때 한 번
  }, []);

  /** 장면이 정해진 빈 자리의 사진 만들기 (only = 그 자리 하나만) */
  async function draw(to: Post, only?: number) {
    const spots = to.blocks.flatMap((b, i) => (b.kind === "photo" && !b.photo && b.scene && (only === undefined || only === i) ? [{ scene: b.scene }] : [])).slice(0, BLOG_PHOTOS_MAX - photos.length);
    if (!spots.length) return;
    setBusy("photo");
    setNote("");
    const made = await Promise.all(spots.map((s) => moodPhoto(s.scene, "4:3", "a blog post").then(markSample).catch(() => null)));
    const got = spots.flatMap((s, k) => (made[k] ? [{ scene: s.scene, photo: made[k] }] : []));
    setPhotos((ps) => [...ps, ...got.map((x) => x.photo)]);
    // 그리는 동안 글을 고쳤을 수 있어 장면으로 자리를 찾는다
    const at = (b: Block) => (b.kind === "photo" && !b.photo ? got.findIndex((x) => x.scene === b.scene) : -1);
    setNow((p) => p && { ...p, blocks: p.blocks.map((b) => (at(b) >= 0 ? { ...b, photo: photos.length + 1 + at(b) } : b)) });
    if (got.length < spots.length) setNote("만들지 못한 사진이 있어요. 다시 눌러 주세요.");
    setBusy("");
  }

  const setBlock = (i: number, v: Partial<Block> | null) => setNow((p) => p && { ...p, blocks: v ? p.blocks.map((b, k) => (k === i ? { ...b, ...v } : b)) : p.blocks.filter((_, k) => k !== i) });
  function undo() {
    setNow(past[past.length - 1]);
    setPast((h) => h.slice(0, -1));
  }
  /** 그 문단만 보내서 줄인다. 다른 문단은 글자도 바뀌지 않는다 */
  async function shorten(b: Block) {
    if (!now || busy) return;
    setBusy("talk");
    setNote("");
    setShort(null);
    try {
      const out = await post<{ post: Post | null }>("/api/auto/blog-talk", {
        talk: [{ who: "me", text: "이 문단만 더 짧게 줄여 주세요. 사실과 말투는 그대로 두고, 소제목 · 사진 자리 · 새 내용은 더하지 마세요." }],
        post: { titles: now.titles, blocks: [b], tags: now.tags },
      });
      const to = (out.post?.blocks ?? []).flatMap((x) => (x.kind === b.kind ? [x.text] : [])).join("\n\n");
      if (to && to.length < b.text.length) setShort({ from: b.text, to });
      else setNote("이 문단은 더 줄이지 못했어요.");
    } catch (e) {
      setNote(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  }
  async function copy(what: string, plain: string, html?: string) {
    try {
      if (!html) throw new Error("plain");
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([plain], { type: "text/plain" }), "text/html": new Blob([html], { type: "text/html" }) })]);
    } catch {
      await navigator.clipboard.writeText(plain).catch(() => null);
    }
    setCopied(what);
    window.setTimeout(() => setCopied(""), 2000);
  }
  const order = now ? photoOrder(now) : new Map<number, number>();
  async function savePhotos() {
    const files = await Promise.all([...order].map(async ([i, n]) => ({ blob: await (await fetch(photos[now!.blocks[i].photo - 1].src)).blob(), name: `블로그-${String(n).padStart(2, "0")}.jpg` })));
    await saver.save(files);
  }
  const toDraw = now ? now.blocks.filter((b) => b.kind === "photo" && !b.photo && b.scene).length : 0;
  const pick = (i: number, label: string) => (
    <label className={cn("press inline-flex min-h-10 cursor-pointer items-center rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink", (full || busy) && "pointer-events-none opacity-40")}>
      {label}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={async (e) => {
          const at = photos.length + 1;
          if (await add(e.target.files)) setBlock(i, { photo: at });
        }}
      />
    </label>
  );

  return (
    <div className={cn("flex min-h-[calc(100dvh-4rem-var(--tabbar))] flex-col md:min-h-full", now ? "lg:grid lg:h-full lg:grid-cols-[minmax(360px,440px)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_auto]" : "mx-auto max-w-[760px] lg:h-full")}>
      <TalkLog title="블로그" onNew={now || msgs.length > 1 ? () => void startOver() : null} msgs={msgs} waiting={busy === "talk" ? "PROMO가 원고를 작성하고 있어요" : busy === "photo" ? "PROMO가 사진을 제작하고 있어요" : ""} busy={Boolean(busy)} note={note} chips={chips} onChip={(c) => void send(c)} />

      {now && (
        <section aria-label="글" className="bg-subtle px-4 py-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:overflow-y-auto lg:px-8">
          <div className="mx-auto max-w-[720px] space-y-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {past.length > 0 && <Chip onClick={undo}>되돌리기</Chip>}
              {toDraw > 0 && (
                <Button variant="secondary" loading={busy === "photo"} disabled={Boolean(busy)} onClick={() => void draw(now)}>
                  사진 {toDraw}장 만들기
                </Button>
              )}
              {order.size > 0 && (
                <Button variant="secondary" disabled={Boolean(busy)} onClick={() => void savePhotos()}>
                  사진 다운로드
                </Button>
              )}
              <Button
                onClick={() => {
                  const c = copyOf(now);
                  void copy("post", c.plain, c.html);
                }}
              >
                {copied === "post" ? "복사했어요" : "글 복사"}
              </Button>
            </div>
            {saver.retry && <div className="flex justify-end">{saver.retry}</div>}

            <article className="space-y-6 rounded-panel border border-line bg-white px-5 py-8 sm:px-10 sm:py-12">
              <header className="space-y-4">
                <Editable value={now.titles[0]} label="제목" className="text-2xl font-bold text-ink" onSave={(v) => setNow({ ...now, titles: [v || now.titles[0], ...now.titles.slice(1)] })} />
                <div className="flex flex-wrap gap-2">
                  <Chip onClick={() => void copy("title", now.titles[0])}>{copied === "title" ? "복사했어요" : "제목 복사"}</Chip>
                  {now.titles.slice(1).map((t) => (
                    <Chip key={t} onClick={() => setNow({ ...now, titles: [t, ...now.titles.filter((x) => x !== t)] })}>
                      {t}
                    </Chip>
                  ))}
                </div>
              </header>
              {now.blocks.map((b, i) => {
                if (b.kind !== "photo")
                  return (
                    <div key={i} className="space-y-2">
                      <Editable
                        value={b.text}
                        label={b.kind === "heading" ? "소제목" : "글"}
                        onSave={(v) => setBlock(i, v ? { text: v } : null)}
                        className={cn(b.kind === "heading" && "pt-4 text-xl font-bold text-ink", b.kind === "text" && "leading-8 text-ink", b.kind === "quote" && "border-l-4 border-line pl-4 text-lg font-semibold text-ink", b.kind === "list" && "rounded-card border border-line px-5 py-4 leading-8 text-ink")}
                      />
                      {b.kind === "text" && short?.from === b.text ? (
                        <div className="space-y-3 rounded-card bg-subtle p-4">
                          <p className="text-sm font-semibold text-ink tabular-nums">
                            줄인 문단 · {b.text.length}자 → {short.to.length}자
                          </p>
                          <p className="leading-8 whitespace-pre-line text-ink">{short.to}</p>
                          <div className="flex gap-2">
                            <Chip
                              onClick={() => {
                                setPast((h) => [...h.slice(-9), now]);
                                setBlock(i, { text: short.to });
                                setShort(null);
                              }}
                            >
                              이 문단으로 바꾸기
                            </Chip>
                            <Chip onClick={() => setShort(null)}>그대로 두기</Chip>
                          </div>
                        </div>
                      ) : (
                        b.kind === "text" && b.text.length > 80 && <Chip onClick={() => void shorten(b)}>이 문단만 짧게</Chip>
                      )}
                    </div>
                  );
                const ph = b.photo ? photos[b.photo - 1] : null;
                return (
                  <figure key={i} className={cn("space-y-3", !ph && "rounded-card border border-dashed border-line px-5 py-6 text-center")}>
                    {ph ? <img src={ph.src} alt={b.text} className="w-full rounded-print" /> : <figcaption className="text-body">{b.text}</figcaption>}
                    <div className={cn("flex flex-wrap gap-2", !ph && "justify-center")}>
                      {pick(i, ph ? "사진 바꾸기" : "사진 넣기")}
                      {!ph && b.scene && (
                        <Chip onClick={() => void (busy || draw(now, i))}>사진 만들기</Chip>
                      )}
                      <Chip onClick={() => setBlock(i, null)}>빼기</Chip>
                    </div>
                  </figure>
                );
              })}
              {now.tags.length > 0 && (
                <Editable value={now.tags.map((t) => `#${t}`).join(" ")} label="해시태그" className="text-sm text-body" onSave={(v) => setNow({ ...now, tags: v.split(/[\s#,]+/).filter(Boolean) })} />
              )}
            </article>
            <label className="block space-y-2 text-sm font-semibold text-ink">
              메모 · 글 복사에서 제외
              <Textarea rows={3} maxLength={2000} value={now.memo ?? ""} onChange={(e) => setNow({ ...now, memo: e.target.value })} />
            </label>
          </div>
        </section>
      )}

      <TalkForm
        value={input}
        onChange={setInput}
        onSend={() => void send(input)}
        placeholder={now ? "예) 도입부를 더 간결하게" : "예) 새로 출시한 딸기 케이크 소개"}
        pending={photos.slice(photos.length - fresh)}
        canAdd={!full}
        onFiles={async (files) => {
          const n = await add(files);
          setFresh((f) => f + n);
        }}
        busy={Boolean(busy)}
        primary={!now}
      />
    </div>
  );
}
