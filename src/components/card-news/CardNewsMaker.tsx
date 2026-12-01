"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { saveFiles } from "@/components/ui/saveFiles";
import { INDUSTRIES, type IndustryId } from "@/components/auto-banner/brief";
import { cn } from "@/lib/utils/cn";
import { INNER_LABEL, INNER_LOOKS, INNER_MAX, LINE_MAX, type InnerLook } from "./cardNewsShape";

/**
 * 카드뉴스 만들기 — 정보형 새 엔진 (2026-12-01 대표 "인스타 카드뉴스는 정보성 공유글이야" · "다음 차례 쭉 진행해").
 * 차례: 업종 → 가게 이름 → 주제(직접 · 알아서 3개) → 꼭 넣을 내용(선택) → 장 수 → 글 확인(고치기) → 만들기.
 * 글 = /api/auto/cardnews, 그림 = 관리자 시험 엔진(/api/admin/lab, 카드 짜임 + 표지 따라 그리기). 손님에게 열기 전이라 관리자만.
 * 손님에게 열 때는 그림을 /api/auto/full(쿠폰 · 디자인 저장 · series)로 바꾼다.
 */

type Plan = { cover: string[]; inner: { look: InnerLook; texts: string[] }[]; summary: string[]; shop: string[] };
type Page = { look: "cncover" | InnerLook | "cnsummary" | "cnshop"; texts: string[] };
type Mode = "longer" | "shorter" | "easier";
const MODES: { id: Mode; label: string }[] = [
  { id: "longer", label: "더 자세히" },
  { id: "shorter", label: "더 짧게" },
  { id: "easier", label: "더 쉽게" },
];
const isInner = (p: Page): p is Page & { look: InnerLook } => (INNER_LOOKS as readonly string[]).includes(p.look);

/** 안쪽 장 소제목 앞 번호를 순서대로 다시 매김 ("01. …") */
function renumber(ps: Page[]): Page[] {
  let n = 0;
  return ps.map((p) => {
    if (!isInner(p)) return p;
    n += 1;
    const [head = "", ...rest] = p.texts;
    return { ...p, texts: [`${String(n).padStart(2, "0")}. ${head.replace(/^\d{1,2}\.\s*/, "")}`.slice(0, 40), ...rest] };
  });
}
type Shot = { status: "wait" | "drawing" | "done" | "error"; image?: string; textOk?: boolean; message?: string };

const ORDER: IndustryId[] = ["food", "cafe", "fitness", "skin", "hair", "nail", "clinic", "academy", "store"];
const EN: Record<IndustryId, string> = {
  food: "Korean restaurant",
  cafe: "cafe and bakery",
  fitness: "fitness, pilates and yoga studio",
  skin: "skin care salon",
  hair: "hair salon",
  nail: "nail salon",
  clinic: "clinic",
  academy: "academy",
  store: "local shop",
  etc: "local shop",
};
const LABEL: Record<Page["look"], string> = { cncover: "표지", cninner: "안쪽 장", cnlist: "안쪽 장", cntext: "안쪽 장", cnsummary: "요약", cnshop: "가게 장" };

function pagesOf(p: Plan): Page[] {
  return [
    { look: "cncover", texts: p.cover },
    ...p.inner.map((x) => ({ look: x.look, texts: x.texts })),
    ...(p.summary.length ? [{ look: "cnsummary" as const, texts: p.summary }] : []),
    { look: "cnshop", texts: p.shop },
  ];
}

/** 글 내용만 담은 흰 밑그림 (엔진은 밑그림을 글 내용으로만 쓴다) */
function draft(texts: string[]): string {
  const c = document.createElement("canvas");
  c.width = 800;
  c.height = 1000;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 800, 1000);
  g.fillStyle = "#000";
  g.font = "bold 36px sans-serif";
  texts.forEach((t, i) => g.fillText(t, 40, 120 + i * 70));
  return c.toDataURL("image/jpeg", 0.8);
}

async function post<T>(url: string, body: unknown): Promise<T & { ok?: boolean; message?: string }> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error(j.message || "잠시 뒤 다시 눌러 주세요.");
  return j;
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("press rounded-full border px-4 py-2 text-sm", on ? "border-brand-500 bg-brand-500 text-white" : "border-line bg-white text-ink hover:border-ink")}>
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

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

export default function CardNewsMaker({ initialShop = "", initialIndustry = "", initialTopic = "" }: { initialShop?: string; initialIndustry?: string; initialTopic?: string }) {
  const [industry, setIndustry] = useState<IndustryId | "">(ORDER.includes(initialIndustry as IndustryId) ? (initialIndustry as IndustryId) : "");
  const [shop, setShop] = useState(initialShop);
  const [topic, setTopic] = useState(initialTopic);
  const [topics, setTopics] = useState<string[]>([]);
  const [memo, setMemo] = useState("");
  const [count, setCount] = useState<4 | 6 | 8>(6);
  const [aspect, setAspect] = useState<"4:5" | "1:1">("4:5");
  const [busy, setBusy] = useState<"" | "topics" | "write" | "draw">("");
  const [error, setError] = useState("");
  const [pages, setPages] = useState<Page[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);

  const indLabel = INDUSTRIES.find((i) => i.id === industry)?.label ?? "";
  const ready = Boolean(industry && shop.trim() && topic.trim().length >= 2);

  async function suggest() {
    if (!industry) return;
    setBusy("topics");
    setError("");
    try {
      const j = await post<{ topics: string[] }>("/api/auto/cardnews", { action: "topics", industry: indLabel, memo });
      setTopics(j.topics);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  }

  async function write() {
    setBusy("write");
    setError("");
    setShots([]);
    try {
      const j = await post<{ plan: Plan }>("/api/auto/cardnews", { action: "write", industry: indLabel, topic, memo, shop: shop.trim(), pages: count });
      setPages(pagesOf(j.plan));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  }

  function edit(pi: number, li: number, value: string) {
    setPages((ps) => ps.map((p, i) => (i === pi ? { ...p, texts: p.texts.map((t, j) => (j === li ? value.slice(0, 40) : t)) } : p)));
  }

  // ── 구성 바꾸기 (2026-12-01 대표 "내용 구성 문장 나누기가 너무 단순해, 사용자가 바꿀 수 있게") ──
  // 장 순서 · 수가 바뀌면 그린 그림과 장이 어긋나므로 그림은 비운다 (글만 고친 장은 "다시 그리기"로)
  function restructure(f: (ps: Page[]) => Page[]) {
    setPages((ps) => renumber(f(ps)));
    setShots([]);
  }
  const lineMax = (p: Page) => LINE_MAX[p.look];
  function addLine(pi: number) {
    setPages((ps) => ps.map((p, i) => (i === pi && p.texts.length < lineMax(p) ? { ...p, texts: [...p.texts, ""] } : p)));
  }
  function removeLine(pi: number, li: number) {
    setPages((ps) => ps.map((p, i) => (i === pi && p.texts.length > 1 ? { ...p, texts: p.texts.filter((_, j) => j !== li) } : p)));
  }
  /** 한 줄을 둘로 나누기 (가운데 띄어쓰기에서) · 아래 줄과 합치기 */
  function splitLine(pi: number, li: number) {
    setPages((ps) =>
      ps.map((p, i) => {
        if (i !== pi || p.texts.length >= lineMax(p)) return p;
        const t = p.texts[li];
        const mid = t.indexOf(" ", Math.floor(t.length / 2)) > 0 ? t.indexOf(" ", Math.floor(t.length / 2)) : t.lastIndexOf(" ");
        if (mid <= 0) return p;
        return { ...p, texts: [...p.texts.slice(0, li), t.slice(0, mid).trim(), t.slice(mid).trim(), ...p.texts.slice(li + 1)] };
      }),
    );
  }
  function joinLine(pi: number, li: number) {
    setPages((ps) => ps.map((p, i) => (i === pi && li + 1 < p.texts.length ? { ...p, texts: [...p.texts.slice(0, li), `${p.texts[li]} ${p.texts[li + 1]}`.slice(0, 40), ...p.texts.slice(li + 2)] } : p)));
  }
  function setLook(pi: number, look: InnerLook) {
    setPages((ps) => ps.map((p, i) => (i === pi ? { ...p, look, texts: p.texts.slice(0, LINE_MAX[look]) } : p)));
    setShots((s) => s.map((x, i) => (i === pi ? { status: "wait" } : x)));
  }
  function movePage(pi: number, dir: -1 | 1) {
    restructure((ps) => {
      const j = pi + dir;
      if (!isInner(ps[pi]) || !ps[j] || !isInner(ps[j])) return ps;
      const next = [...ps];
      [next[pi], next[j]] = [next[j], next[pi]];
      return next;
    });
  }
  const innerCount = pages.filter(isInner).length;
  function removePage(pi: number) {
    if (innerCount <= 1) return;
    restructure((ps) => ps.filter((_, i) => i !== pi));
  }
  function addPage() {
    if (innerCount >= INNER_MAX) return;
    restructure((ps) => {
      const last = ps.map(isInner).lastIndexOf(true);
      return [...ps.slice(0, last + 1), { look: "cninner", texts: ["소제목", "설명"] }, ...ps.slice(last + 1)];
    });
  }
  const [rewriting, setRewriting] = useState(-1);
  async function rewrite(pi: number, mode: Mode) {
    const p = pages[pi];
    setRewriting(pi);
    setError("");
    try {
      const j = await post<{ lines: string[] }>("/api/auto/cardnews", { action: "rewrite", industry: indLabel, topic, memo, look: p.look, texts: p.texts.map((t) => t.trim()).filter(Boolean), mode });
      setPages((ps) => renumber(ps.map((x, i) => (i === pi ? { ...x, texts: j.lines } : x))));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRewriting(-1);
    }
  }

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
        subject: `${topic} — for a ${EN[industry as IndustryId]}`.slice(0, 200),
        industry: EN[industry as IndustryId],
        ...(industry && industry !== "etc" ? { industryId: industry } : {}),
        ...(cover ? { series: { image: cover } } : {}),
      });
      setShots((s) => s.map((x, k) => (k === i ? { status: "done", image: j.image, textOk: j.textOk } : x)));
      return j.image;
    } catch (e) {
      setShots((s) => s.map((x, k) => (k === i ? { status: "error", message: e instanceof Error ? e.message : String(e) } : x)));
      return undefined;
    }
  }

  async function drawAll() {
    setBusy("draw");
    setError("");
    setShots(pages.map(() => ({ status: "wait" })));
    const cover = await drawOne(0, pages[0]);
    if (!cover) {
      setError("표지를 그리지 못해서 멈췄어요. 표지부터 다시 눌러 주세요.");
      setBusy("");
      return;
    }
    // 안쪽 장은 표지를 따라 2장씩 (서버 메모리 512MB)
    const rest = pages.slice(1).map((p, k) => ({ p, i: k + 1 }));
    for (let k = 0; k < rest.length; k += 2) await Promise.all(rest.slice(k, k + 2).map(({ p, i }) => drawOne(i, p, cover)));
    setBusy("");
  }

  async function redraw(i: number) {
    const cover = i === 0 ? undefined : shots[0]?.image;
    await drawOne(i, pages[i], cover);
  }

  async function saveAll() {
    const files = await Promise.all(
      shots.map(async (s, i) => (s.image ? { blob: await (await fetch(s.image)).blob(), name: `카드뉴스-${String(i + 1).padStart(2, "0")}.jpg` } : null)),
    );
    await saveFiles(files.filter((f): f is { blob: Blob; name: string } => Boolean(f)));
  }

  const done = shots.length > 0 && shots.every((s) => s.status === "done" || s.status === "error");

  return (
    <div className="mx-auto max-w-[720px] space-y-8 px-5 pb-20 pt-8">
      <h1 className="text-xl font-bold">카드뉴스</h1>

      <Step title="어떤 가게인가요?">
        <div className="flex flex-wrap gap-2">
          {ORDER.map((id) => (
            <Chip key={id} on={industry === id} onClick={() => setIndustry(id)}>
              {INDUSTRIES.find((i) => i.id === id)?.label}
            </Chip>
          ))}
        </div>
        <Input value={shop} onChange={(e) => setShop(e.target.value.slice(0, 30))} placeholder="가게 이름" aria-label="가게 이름" />
      </Step>

      <Step title="어떤 이야기를 나눌까요?">
        <Input value={topic} onChange={(e) => setTopic(e.target.value.slice(0, 60))} placeholder="예) 국밥 더 맛있게 먹는 법" aria-label="주제" />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={suggest} loading={busy === "topics"} disabled={!industry || Boolean(busy)}>
            알아서 골라 주세요
          </Button>
          {topics.map((t) => (
            <Chip key={t} on={topic === t} onClick={() => setTopic(t)}>
              {t}
            </Chip>
          ))}
        </div>
      </Step>

      <Step title="꼭 넣을 내용이 있나요?">
        <Textarea rows={3} value={memo} onChange={(e) => setMemo(e.target.value.slice(0, 600))} placeholder="예) 사골을 12시간 끓여요 (없으면 비워 두세요)" aria-label="꼭 넣을 내용" />
      </Step>

      <Step title="몇 장으로 만들까요?">
        <div className="flex flex-wrap gap-2">
          {([4, 6, 8] as const).map((n) => (
            <Chip key={n} on={count === n} onClick={() => setCount(n)}>
              {n}장
            </Chip>
          ))}
          <span className="mx-1 self-center text-line">|</span>
          {(["4:5", "1:1"] as const).map((a) => (
            <Chip key={a} on={aspect === a} onClick={() => setAspect(a)}>
              {a}
            </Chip>
          ))}
        </div>
        <Button onClick={write} loading={busy === "write"} disabled={!ready || Boolean(busy)} block>
          글 쓰기
        </Button>
      </Step>

      {error && <p className="text-sm text-danger" role="alert">{error}</p>}

      {pages.length > 0 && (
        <Step title="이렇게 만들게요">
          <ol className="space-y-4">
            {pages.map((p, pi) => (
              <li key={pi} className="space-y-3 rounded-card border border-line p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-muted">
                    {pi + 1}. {LABEL[p.look]}
                  </p>
                  {isInner(p) && (
                    <div className="flex gap-1 text-sm">
                      <IconBtn label="앞으로" onClick={() => movePage(pi, -1)} disabled={!pages[pi - 1] || !isInner(pages[pi - 1])}>
                        ↑
                      </IconBtn>
                      <IconBtn label="뒤로" onClick={() => movePage(pi, 1)} disabled={!pages[pi + 1] || !isInner(pages[pi + 1])}>
                        ↓
                      </IconBtn>
                      <IconBtn label="이 장 빼기" onClick={() => removePage(pi)} disabled={innerCount <= 1}>
                        ✕
                      </IconBtn>
                    </div>
                  )}
                </div>
                {isInner(p) && (
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`${pi + 1}장 짜임`}>
                    {INNER_LOOKS.map((l) => (
                      <Chip key={l} on={p.look === l} onClick={() => setLook(pi, l)}>
                        {INNER_LABEL[l]}
                      </Chip>
                    ))}
                  </div>
                )}
                {p.texts.map((t, li) => (
                  <div key={li} className="flex items-center gap-1">
                    <Input value={t} onChange={(e) => edit(pi, li, e.target.value)} aria-label={`${pi + 1}장 ${li + 1}째 줄`} className="min-w-0 flex-1" />
                    <IconBtn label="둘로 나누기" onClick={() => splitLine(pi, li)} disabled={p.texts.length >= lineMax(p) || !t.trim().includes(" ")}>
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
                  <Button variant="ghost" size="sm" onClick={() => addLine(pi)} disabled={p.texts.length >= lineMax(p)}>
                    + 줄 추가
                  </Button>
                  {MODES.map((m) => (
                    <Button key={m.id} variant="secondary" size="sm" onClick={() => rewrite(pi, m.id)} loading={rewriting === pi} disabled={rewriting >= 0 || Boolean(busy)}>
                      {m.label}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          <Button variant="secondary" onClick={addPage} disabled={innerCount >= INNER_MAX || Boolean(busy)} block>
            + 안쪽 장 추가
          </Button>
          <Button onClick={drawAll} loading={busy === "draw"} disabled={Boolean(busy)} block>
            만들기 · 카드뉴스 {pages.length}장
          </Button>
        </Step>
      )}

      {shots.length > 0 && (
        <section className="space-y-3">
          <div className="flex snap-x gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
            {shots.map((s, i) => (
              <figure key={i} className="w-[70%] shrink-0 snap-start space-y-2 md:w-auto">
                <div className={cn("flex items-center justify-center overflow-hidden rounded-print bg-subtle shadow-object", aspect === "4:5" ? "aspect-[4/5]" : "aspect-square")}>
                  {s.image ? <img src={s.image} alt={`${i + 1}장`} className="h-full w-full object-cover" /> : <span className="text-sm text-muted">{s.status === "error" ? s.message : s.status === "drawing" ? "그리는 중…" : "기다리는 중"}</span>}
                </div>
                <figcaption className="flex items-center justify-between text-sm">
                  <span className="text-muted">
                    {i + 1}/{shots.length}
                    {s.status === "done" && s.textOk === false ? " · 글자 확인 필요" : ""}
                  </span>
                  {(s.status === "done" || s.status === "error") && (
                    <button type="button" className="font-semibold text-ink underline" onClick={() => redraw(i)} disabled={Boolean(busy)}>
                      다시 그리기
                    </button>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
          {done && (
            <Button onClick={saveAll} block>
              다운로드
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
