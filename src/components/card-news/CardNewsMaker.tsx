"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { saveFiles } from "@/components/ui/saveFiles";
import { INDUSTRIES, type IndustryId } from "@/components/auto-banner/brief";
import { cn } from "@/lib/utils/cn";

/**
 * 카드뉴스 만들기 — 정보형 새 엔진 (2026-12-01 대표 "인스타 카드뉴스는 정보성 공유글이야" · "다음 차례 쭉 진행해").
 * 차례: 업종 → 가게 이름 → 주제(직접 · 알아서 3개) → 꼭 넣을 내용(선택) → 장 수 → 글 확인(고치기) → 만들기.
 * 글 = /api/auto/cardnews, 그림 = 관리자 시험 엔진(/api/admin/lab, 카드 짜임 + 표지 따라 그리기). 손님에게 열기 전이라 관리자만.
 * 손님에게 열 때는 그림을 /api/auto/full(쿠폰 · 디자인 저장 · series)로 바꾼다.
 */

type Plan = { cover: string[]; inner: string[][]; summary: string[]; shop: string[] };
type Page = { look: "cncover" | "cninner" | "cnsummary" | "cnshop"; texts: string[] };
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
const LABEL: Record<Page["look"], string> = { cncover: "표지", cninner: "안쪽 장", cnsummary: "요약", cnshop: "가게 장" };

function pagesOf(p: Plan): Page[] {
  return [
    { look: "cncover", texts: p.cover },
    ...p.inner.map((t) => ({ look: "cninner" as const, texts: t })),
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
              <li key={pi} className="space-y-2 rounded-card border border-line p-4">
                <p className="text-sm font-semibold text-muted">
                  {pi + 1}. {LABEL[p.look]}
                </p>
                {p.texts.map((t, li) => (
                  <Input key={li} value={t} onChange={(e) => edit(pi, li, e.target.value)} aria-label={`${pi + 1}장 ${li + 1}째 줄`} />
                ))}
              </li>
            ))}
          </ol>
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
