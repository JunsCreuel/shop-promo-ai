"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { saveFiles } from "@/components/ui/saveFiles";
import { cn } from "@/lib/utils/cn";
import { CATEGORIES, CATEGORY_LABEL, INNER_LOOKS, INNER_MAX, LINE_MAX, LOOK_LABEL, QUESTIONS, type CardLookId, type Category, type Question } from "./cardNewsShape";

/**
 * 카드뉴스 에이전트 (2026-12-01 대표 "카드뉴스는 홍보물이랑 다른 접근방식" · "에이전트화는 모든 부분에" · "에이전트 만들어").
 * 자유 글(또는 분야 칩 · "알아서 해 줘") → 분야 · 주제를 알아듣고 → 분야별로 빠진 것만 묻고 → 몇 장 → "이렇게 만들게요" 목차
 * (대화로 고치기 + 직접 고치기) → 만들기(표지 → 안쪽 장은 표지를 따라) → 결과 뒤에도 대화로 고치고 바뀐 장만 다시 그리기.
 * 가게 · 업종 · 할인 질문은 하지 않는다. 글 = /api/auto/cardnews, 그림 = 관리자 시험 엔진(/api/admin/lab) — 손님에게 열기 전이라 관리자만.
 */

type Page = { look: CardLookId; texts: string[]; scene: string };
type Shot = { status: "wait" | "drawing" | "done" | "error"; image?: string; textOk?: boolean; message?: string };
type Msg = { who: "bot" | "me"; text: string };
type Ask = (Question & { kind: "q" }) | { kind: "topic" } | { kind: "pages" } | { kind: "start" };
type Mode = "longer" | "shorter" | "easier";
const MODES: { id: Mode; label: string }[] = [
  { id: "longer", label: "더 자세히" },
  { id: "shorter", label: "더 짧게" },
  { id: "easier", label: "더 쉽게" },
];
const NUMBERED = (l: CardLookId) => (INNER_LOOKS as readonly string[]).includes(l);
const FIXED: readonly CardLookId[] = ["cncover", "cnbigcover", "cnsummary", "cnshop", "cnclose"];

/** 번호 붙는 안쪽 장의 소제목 번호를 순서대로 다시 매김 */
function renumber(ps: Page[]): Page[] {
  let n = 0;
  return ps.map((p) => {
    if (!NUMBERED(p.look)) return p;
    n += 1;
    const [head = "", ...rest] = p.texts;
    return { ...p, texts: [`${String(n).padStart(2, "0")}. ${head.replace(/^\d{1,2}\.\s*/, "")}`.slice(0, 40), ...rest] };
  });
}

function draft(texts: string[]): string {
  const c = document.createElement("canvas");
  c.width = 800;
  c.height = 1000;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 800, 1000);
  g.fillStyle = "#000";
  g.font = "bold 34px sans-serif";
  texts.forEach((t, i) => g.fillText(t, 40, 110 + i * 64));
  return c.toDataURL("image/jpeg", 0.8);
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error(j.message || "잠시 뒤 다시 눌러 주세요.");
  return j as T;
}

function Chip({ on, onClick, children, disabled }: { on?: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} className={cn("press inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold disabled:opacity-40", on ? "border-brand-500 bg-brand-50 text-ink" : "border-line bg-white text-body hover:border-ink")}>
      {children}
    </button>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} className="press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn border border-line bg-white text-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-30">
      {children}
    </button>
  );
}

export default function CardNewsMaker({ initialTopic = "" }: { initialShop?: string; initialIndustry?: string; initialTopic?: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ who: "bot", text: "어떤 카드뉴스를 만들까요?" }]);
  const [ask, setAsk] = useState<Ask>({ kind: "start" });
  const [queue, setQueue] = useState<Question[]>([]);
  const [category, setCategory] = useState<Category | "">("");
  const [topic, setTopic] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [count, setCount] = useState<4 | 6 | 8>(6);
  const [aspect, setAspect] = useState<"4:5" | "1:1">("4:5");
  const [pages, setPages] = useState<Page[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [input, setInput] = useState(initialTopic);
  const [busy, setBusy] = useState("");
  const [rewriting, setRewriting] = useState(-1);
  const endRef = useRef<HTMLDivElement>(null);

  // scrollIntoView 가 값을 돌려주는 브라우저가 있어(크롬 새 판) 효과가 그 값을 정리 함수로 부르다 화면이 멈췄음 — 중괄호로 아무것도 돌려주지 않게
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, ask, pages.length, shots.length]);

  const say = (who: Msg["who"], text: string) => setMsgs((m) => [...m, { who, text }]);
  const fail = (e: unknown) => say("bot", e instanceof Error ? e.message : String(e));

  /** 다음 질문으로 (빠진 것만, 다 물었으면 장 수 → 쓰기) */
  function next(q: Question[], cat: Category, tp: string, ans: Record<string, string>) {
    if (!tp) {
      setAsk({ kind: "topic" });
      say("bot", "어떤 이야기를 나눌까요?");
      return;
    }
    const rest = q.filter((x) => !ans[x.id]?.trim());
    if (rest.length) {
      setQueue(rest.slice(1));
      setAsk({ ...rest[0], kind: "q" });
      say("bot", rest[0].q);
      return;
    }
    setAsk({ kind: "pages" });
    say("bot", "몇 장으로 만들까요?");
    void cat;
  }

  async function start(text: string) {
    say("me", text);
    setBusy("understand");
    try {
      const j = await post<{ category: Category; topic: string; known: Record<string, string> }>("/api/auto/cardnews", { action: "understand", text });
      setCategory(j.category);
      setTopic(j.topic);
      setAnswers(j.known);
      say("bot", `${CATEGORY_LABEL[j.category]} 카드뉴스로 만들게요.`);
      next(QUESTIONS[j.category], j.category, j.topic, j.known);
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }

  function pickCategory(c: Category) {
    say("me", CATEGORY_LABEL[c]);
    setCategory(c);
    next(QUESTIONS[c], c, "", {});
  }

  async function suggest(seed: string) {
    setBusy("topics");
    try {
      const j = await post<{ topics: string[] }>("/api/auto/cardnews", { action: "topics", seed, category });
      setTopics(j.topics);
      if (ask.kind === "start") {
        setAsk({ kind: "topic" });
        say("bot", "이런 주제는 어때요?");
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }

  async function chooseTopic(t: string) {
    if (!category) return start(t);
    say("me", t);
    setTopic(t);
    setTopics([]);
    next(QUESTIONS[category], category, t, answers);
  }

  function answer(value: string) {
    if (ask.kind !== "q" || !category) return;
    say("me", value || "따로 없어요");
    const ans = { ...answers, [ask.id]: value };
    setAnswers(ans);
    next(queue, category, topic, ans);
  }

  async function write(n: 4 | 6 | 8) {
    if (!category) return;
    setCount(n);
    say("me", `${n}장`);
    setAsk({ kind: "start" });
    setBusy("write");
    try {
      const j = await post<{ pages: Page[] }>("/api/auto/cardnews", { action: "write", category, topic, answers, account: answers.account ?? "", pages: n });
      setPages(j.pages);
      setShots([]);
      say("bot", "이렇게 만들게요. 바꿀 곳은 말로 하거나 바로 고쳐 주세요.");
    } catch (e) {
      fail(e);
      setAsk({ kind: "pages" });
    } finally {
      setBusy("");
    }
  }

  async function revise(text: string) {
    if (!category) return;
    say("me", text);
    setBusy("revise");
    try {
      const j = await post<{ pages: Page[]; reply: string }>("/api/auto/cardnews", { action: "revise", category, topic, answers, pages, instruction: text });
      const nextPages = renumber(j.pages);
      // 그린 뒤라면 글이 바뀐 장만 다시 그리게 표시
      setShots((s) => (s.length ? nextPages.map((p, i) => (s[i] && JSON.stringify(pages[i]) === JSON.stringify(p) ? s[i] : { status: "wait" })) : s));
      setPages(nextPages);
      say("bot", j.reply || "고쳤어요.");
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  }

  function send() {
    const t = input.trim();
    if (!t || busy) return;
    setInput("");
    if (ask.kind === "q") return answer(t);
    if (ask.kind === "topic") return void chooseTopic(t);
    if (pages.length) return void revise(t);
    return void start(t);
  }

  // ── 직접 고치기 (2026-12-01 대표 "구성 · 문장 나누기를 사용자가 바꿀 수 있게") ──
  const edit = (pi: number, li: number, v: string) => setPages((ps) => ps.map((p, i) => (i === pi ? { ...p, texts: p.texts.map((t, j) => (j === li ? v.slice(0, 40) : t)) } : p)));
  const restructure = (f: (ps: Page[]) => Page[]) => {
    setPages((ps) => renumber(f(ps)));
    setShots([]);
  };
  const addLine = (pi: number) => setPages((ps) => ps.map((p, i) => (i === pi && p.texts.length < LINE_MAX[p.look] ? { ...p, texts: [...p.texts, ""] } : p)));
  const removeLine = (pi: number, li: number) => setPages((ps) => ps.map((p, i) => (i === pi && p.texts.length > 1 ? { ...p, texts: p.texts.filter((_, j) => j !== li) } : p)));
  const splitLine = (pi: number, li: number) =>
    setPages((ps) =>
      ps.map((p, i) => {
        if (i !== pi || p.texts.length >= LINE_MAX[p.look]) return p;
        const t = p.texts[li];
        const at = t.indexOf(" ", Math.floor(t.length / 2));
        const mid = at > 0 ? at : t.lastIndexOf(" ");
        return mid <= 0 ? p : { ...p, texts: [...p.texts.slice(0, li), t.slice(0, mid).trim(), t.slice(mid).trim(), ...p.texts.slice(li + 1)] };
      }),
    );
  const joinLine = (pi: number, li: number) => setPages((ps) => ps.map((p, i) => (i === pi && li + 1 < p.texts.length ? { ...p, texts: [...p.texts.slice(0, li), `${p.texts[li]} ${p.texts[li + 1]}`.slice(0, 40), ...p.texts.slice(li + 2)] } : p)));
  const setLook = (pi: number, look: CardLookId) => {
    setPages((ps) => ps.map((p, i) => (i === pi ? { ...p, look, texts: p.texts.slice(0, LINE_MAX[look]) } : p)));
    setShots((s) => s.map((x, i) => (i === pi ? { status: "wait" } : x)));
  };
  const movable = (i: number) => Boolean(pages[i]) && !FIXED.includes(pages[i].look);
  const movePage = (pi: number, dir: -1 | 1) =>
    restructure((ps) => {
      const j = pi + dir;
      if (!movable(pi) || !movable(j)) return ps;
      const n = [...ps];
      [n[pi], n[j]] = [n[j], n[pi]];
      return n;
    });
  const innerCount = pages.filter((p) => !FIXED.includes(p.look)).length;
  const removePage = (pi: number) => innerCount > 1 && restructure((ps) => ps.filter((_, i) => i !== pi));
  const addPage = () =>
    innerCount < INNER_MAX &&
    restructure((ps) => {
      const last = ps.map((p) => !FIXED.includes(p.look)).lastIndexOf(true);
      return [...ps.slice(0, last + 1), { look: "cninner", texts: ["소제목", "설명"], scene: topic }, ...ps.slice(last + 1)];
    });
  async function rewrite(pi: number, mode: Mode) {
    const p = pages[pi];
    setRewriting(pi);
    try {
      const j = await post<{ lines: string[] }>("/api/auto/cardnews", { action: "rewrite", topic, answers, look: p.look, texts: p.texts.map((t) => t.trim()).filter(Boolean), mode });
      setPages((ps) => renumber(ps.map((x, i) => (i === pi ? { ...x, texts: j.lines } : x))));
      setShots((s) => s.map((x, i) => (i === pi ? { status: "wait" } : x)));
    } catch (e) {
      fail(e);
    } finally {
      setRewriting(-1);
    }
  }

  // ── 그리기 ──
  async function drawOne(i: number, page: Page, cover?: string): Promise<string | undefined> {
    setShots((s) => s.map((x, k) => (k === i ? { status: "drawing" } : x)));
    try {
      const texts = page.texts.map((t) => t.trim()).filter(Boolean);
      const j = await post<{ image: string; textOk: boolean }>("/api/admin/lab", {
        mode: "full",
        image: draft(texts),
        texts,
        art: "collage",
        aspect,
        look: page.look,
        subject: (page.scene || topic).slice(0, 200),
        industry: "",
        ...(cover ? { series: { image: cover } } : {}),
      });
      setShots((s) => s.map((x, k) => (k === i ? { status: "done", image: j.image, textOk: j.textOk } : x)));
      return j.image;
    } catch (e) {
      setShots((s) => s.map((x, k) => (k === i ? { status: "error", message: e instanceof Error ? e.message : String(e) } : x)));
      return undefined;
    }
  }
  async function drawPages(idx: number[], base: Shot[]) {
    setBusy("draw");
    let cover = base[0]?.image;
    if (idx.includes(0) || !cover) {
      cover = await drawOne(0, pages[0]);
      if (!cover) {
        say("bot", "표지를 그리지 못해서 멈췄어요. 표지 아래 \"다시 그리기\"를 눌러 주세요.");
        setBusy("");
        return;
      }
    }
    const rest = idx.filter((i) => i > 0);
    for (let k = 0; k < rest.length; k += 2) await Promise.all(rest.slice(k, k + 2).map((i) => drawOne(i, pages[i], cover)));
    setBusy("");
  }
  function drawAll() {
    const base = pages.map((): Shot => ({ status: "wait" }));
    setShots(base);
    void drawPages(pages.map((_, i) => i), base);
  }
  function drawChanged() {
    void drawPages(shots.map((s, i) => (s.status === "wait" ? i : -1)).filter((i) => i >= 0), shots);
  }
  async function saveAll() {
    const files = await Promise.all(shots.map(async (s, i) => (s.image ? { blob: await (await fetch(s.image)).blob(), name: `카드뉴스-${String(i + 1).padStart(2, "0")}.jpg` } : null)));
    await saveFiles(files.filter((f): f is { blob: Blob; name: string } => Boolean(f)));
  }

  const drawn = shots.length > 0;
  const waiting = shots.some((s) => s.status === "wait");
  const placeholder = ask.kind === "q" ? (ask.placeholder ?? "답을 적어 주세요") : ask.kind === "topic" ? "예) 겨울철 손 건조 관리법" : pages.length ? "예) 3번 장을 체크 목록으로 바꿔 줘" : "예) 성수동 파스타집 다녀온 거 카드뉴스로 만들어 줘";

  return (
    <div className="mx-auto flex min-h-full max-w-[760px] flex-col gap-6 px-5 pt-8">
      <h1 className="text-xl font-bold">카드뉴스</h1>

      <div className="space-y-3">
        {msgs.map((m, i) =>
          m.who === "me" ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-line rounded-card border border-brand-100 bg-brand-50 px-4 py-3 text-ink">
              {m.text}
            </p>
          ) : (
            <p key={i} className="max-w-[85%] whitespace-pre-line text-lg font-semibold text-ink">
              {m.text}
            </p>
          ),
        )}
        {busy && busy !== "draw" && <p className="text-sm text-muted">PROMO가 생각하는 중…</p>}

        {ask.kind === "start" && !pages.length && !busy && (
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <Chip key={c} onClick={() => pickCategory(c)}>
                {CATEGORY_LABEL[c]}
              </Chip>
            ))}
            <Chip onClick={() => void suggest("")}>알아서 해 줘</Chip>
          </div>
        )}
        {ask.kind === "topic" && !busy && (
          <div className="flex flex-wrap gap-2">
            {topics.map((t) => (
              <Chip key={t} onClick={() => void chooseTopic(t)}>
                {t}
              </Chip>
            ))}
            {!topics.length && <Chip onClick={() => void suggest(input)}>알아서 골라 주세요</Chip>}
          </div>
        )}
        {ask.kind === "q" && !busy && (ask.chips?.length || ask.optional) && (
          <div className="flex flex-wrap gap-2">
            {ask.chips?.map((c) => (
              <Chip key={c} onClick={() => answer(c)}>
                {c}
              </Chip>
            ))}
            {ask.optional && !ask.chips?.length && <Chip onClick={() => answer("")}>따로 없어요</Chip>}
          </div>
        )}
        {ask.kind === "pages" && !busy && (
          <div className="flex flex-wrap gap-2">
            {([4, 6, 8] as const).map((n) => (
              <Chip key={n} on={count === n} onClick={() => void write(n)}>
                {n}장
              </Chip>
            ))}
          </div>
        )}
      </div>

      {pages.length > 0 && (
        <section className="space-y-4 rounded-panel border border-line p-4">
          <h2 className="text-lg font-bold text-ink">이렇게 만들게요</h2>
          <ol className="space-y-4">
            {pages.map((p, pi) => (
              <li key={pi} className="space-y-3 rounded-card border border-line-soft p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-muted">
                    {pi + 1}. {LOOK_LABEL[p.look]}
                  </p>
                  {movable(pi) && (
                    <div className="flex gap-1">
                      <IconBtn label="앞으로" onClick={() => movePage(pi, -1)} disabled={!movable(pi - 1)}>
                        ↑
                      </IconBtn>
                      <IconBtn label="뒤로" onClick={() => movePage(pi, 1)} disabled={!movable(pi + 1)}>
                        ↓
                      </IconBtn>
                      <IconBtn label="이 장 빼기" onClick={() => removePage(pi)} disabled={innerCount <= 1}>
                        ✕
                      </IconBtn>
                    </div>
                  )}
                </div>
                {NUMBERED(p.look) && (
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`${pi + 1}장 짜임`}>
                    {INNER_LOOKS.map((l) => (
                      <Chip key={l} on={p.look === l} onClick={() => setLook(pi, l)}>
                        {LOOK_LABEL[l]}
                      </Chip>
                    ))}
                  </div>
                )}
                {p.texts.map((t, li) => (
                  <div key={li} className="flex items-center gap-1">
                    <Input value={t} onChange={(e) => edit(pi, li, e.target.value)} aria-label={`${pi + 1}장 ${li + 1}째 줄`} className="min-w-0 flex-1" />
                    <IconBtn label="둘로 나누기" onClick={() => splitLine(pi, li)} disabled={p.texts.length >= LINE_MAX[p.look] || !t.trim().includes(" ")}>
                      ⇵
                    </IconBtn>
                    <IconBtn label="아래 줄과 합치기" onClick={() => joinLine(pi, li)} disabled={li + 1 >= p.texts.length}>
                      ⤓
                    </IconBtn>
                    <IconBtn label="줄 빼기" onClick={() => removeLine(pi, li)} disabled={p.texts.length <= 1}>
                      ✕
                    </IconBtn>
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => addLine(pi)} disabled={p.texts.length >= LINE_MAX[p.look]}>
                    + 줄 추가
                  </Button>
                  {MODES.map((m) => (
                    <Button key={m.id} variant="secondary" size="sm" onClick={() => void rewrite(pi, m.id)} loading={rewriting === pi} disabled={rewriting >= 0 || Boolean(busy)}>
                      {m.label}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <Button variant="secondary" onClick={addPage} disabled={innerCount >= INNER_MAX || Boolean(busy)} block>
            + 장 추가
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {(["4:5", "1:1"] as const).map((a) => (
              <Chip key={a} on={aspect === a} onClick={() => setAspect(a)} disabled={drawn}>
                {a}
              </Chip>
            ))}
          </div>
          {!drawn ? (
            <Button onClick={drawAll} loading={busy === "draw"} disabled={Boolean(busy)} block>
              만들기 · 카드뉴스 {pages.length}장
            </Button>
          ) : (
            waiting && (
              <Button onClick={drawChanged} loading={busy === "draw"} disabled={Boolean(busy)} block>
                바뀐 장 그리기
              </Button>
            )
          )}
        </section>
      )}

      {drawn && (
        <section className="space-y-3">
          <div className="flex snap-x gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
            {shots.map((s, i) => (
              <figure key={i} className="w-[70%] shrink-0 snap-start space-y-2 md:w-auto">
                <div className={cn("flex items-center justify-center overflow-hidden rounded-print bg-subtle shadow-object", aspect === "4:5" ? "aspect-[4/5]" : "aspect-square")}>
                  {s.image && s.status !== "wait" ? <img src={s.image} alt={`${i + 1}장`} className="h-full w-full object-cover" /> : <span className="px-3 text-center text-sm text-muted">{s.status === "error" ? s.message : s.status === "drawing" ? "그리는 중…" : "기다리는 중"}</span>}
                </div>
                <figcaption className="flex items-center justify-between text-sm">
                  <span className="text-muted">
                    {i + 1}/{shots.length}
                    {s.status === "done" && s.textOk === false ? " · 글자 확인 필요" : ""}
                  </span>
                  {(s.status === "done" || s.status === "error") && (
                    <button type="button" className="font-semibold text-ink underline" onClick={() => void drawPages([i], shots)} disabled={Boolean(busy)}>
                      다시 그리기
                    </button>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
          {shots.every((s) => s.status === "done" || s.status === "error") && (
            <Button onClick={saveAll} block>
              다운로드
            </Button>
          )}
        </section>
      )}

      <div ref={endRef} />

      <form
        className="sticky bottom-0 z-10 -mx-5 border-t border-line bg-white px-5 py-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div className="mx-auto flex max-w-[760px] items-center gap-2">
          <Input value={input} onChange={(e) => setInput(e.target.value.slice(0, 300))} placeholder={placeholder} aria-label="카드뉴스 에이전트에게 말하기" className="min-w-0 flex-1" />
          <Button type="submit" disabled={!input.trim() || Boolean(busy)}>
            보내기
          </Button>
        </div>
      </form>
    </div>
  );
}
