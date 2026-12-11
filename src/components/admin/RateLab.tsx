"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BANNER_SIZES, type Layer } from "../banner-editor/templates";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "../banner-editor/fonts";
import { LiveCanvas } from "../auto-banner/LiveCanvas";
import { composeFree } from "../auto-banner/composeFree";
import type { SetItem } from "../auto-banner/compose";
import { buildContent } from "../auto-banner/copy";
import { normalizePlan, type LayoutPlan } from "../auto-banner/layoutPlan";
import { EMPTY_BRIEF, INDUSTRIES, briefText, type IndustryId } from "../auto-banner/brief";
import {
  DEFAULT_OPTIONS,
  EMPTY_SHOP,
  PURPOSES,
  type Purpose,
  type ShopInput,
} from "../auto-banner/options";
import { exampleFor } from "../auto-banner/examples";
import { STYLE_IDS, STYLE_PRESETS } from "../auto-banner/presets";
import { callAnalyze, type AiResult } from "../auto-banner/aiClient";
import { buildScene } from "../scene3d/spec";
import { issueText, measureDesign, measureLine, type Measure } from "../scene3d/measure";
import { canRender3d, renderSceneBoxes } from "../scene3d/render";
import {
  RATE_REASONS,
  RATE_SIZES,
  type RateReason,
  type RateSize,
  type RatingSummary,
} from "@/lib/admin/ratingKinds";

/**
 * 디자인 평가 (관리자만, 2026-11-11). 업종·알릴 것·크기를 고르면 예시 내용(examples.ts)으로 분석을 한 번 돌려
 * 실제 만들기와 같은 3D 시안 4장(밑그림, 마무리 렌더 없음)을 그리고, 시안마다 좋음/별로 + 이유를 남긴다.
 * 한 번 뽑을 때 분석 1번(약 70원). 저장은 설계와 평가뿐 (lib/admin/ratings.ts).
 */

type Rating = {
  id?: string;
  good: boolean;
  reasons: RateReason[];
  memo: string;
  saving?: boolean;
  failed?: boolean;
};
type Draft = { plan: LayoutPlan; item: SetItem; measure: Measure; rating?: Rating };
type Batch = {
  key: number;
  industry: IndustryId;
  purpose: Purpose;
  sizeId: RateSize;
  status: "loading" | "done" | "error";
  message?: string;
  title: string;
  drafts: Draft[];
};

const TREND_IDS = STYLE_IDS.filter((st) => Boolean(STYLE_PRESETS[st].layout));
const label = <T extends string>(list: readonly { id: T; label: string }[], id: T) =>
  list.find((x) => x.id === id)?.label ?? id;

/** AI 가 찾은 값으로 빈 칸만 채운다 (만들기 화면과 같은 규칙) */
function mergeAi(prev: ShopInput, r: AiResult["shop"]): ShopInput {
  const next = { ...prev };
  for (const k of ["name", "intro", "phone", "benefit", "period"] as const)
    if (!prev[k].trim() && r[k].trim()) next[k] = r[k].trim();
  const menus = r.menus
    .filter((m) => m.name.trim())
    .map((m) => ({ name: m.name.trim(), price: m.price.trim() }));
  if (menus.length && !prev.menus.some((m) => m.name.trim())) next.menus = menus.slice(0, 8);
  return next;
}

export function RateLab() {
  const [industry, setIndustry] = useState<IndustryId>("skin");
  const [purpose, setPurpose] = useState<Purpose>("event");
  const [sizeId, setSizeId] = useState<RateSize>("xbanner");
  const [batches, setBatches] = useState<Batch[]>([]);
  const [summary, setSummary] = useState<RatingSummary | null>(null);
  const [fontFamily] = useState(() => canvasSansFamily());
  const [tick, setTick] = useState(0);
  const seq = useRef(0);
  const summaryTimer = useRef<number | null>(null);

  // 캔버스 글꼴
  useEffect(() => {
    void Promise.all([
      loadCanvasSans(fontFamily),
      loadFontFor("gothic", "700", "가A1"),
      loadFontFor("gothic", "800", "가A1"),
      loadFontFor("display", "400", "가A1"),
    ]).then(() => setTick((n) => n + 1));
  }, [fontFamily]);

  // 집계 + 지금 고른 업종·크기·알릴 것으로 분석 AI 에게 들어가는 취향 안내
  const [guide, setGuide] = useState("");
  const loadSummary = useCallback(() => {
    const q = new URLSearchParams({ industry, size: sizeId, purpose });
    void fetch(`/api/admin/ratings?${q}`, { cache: "no-store" })
      .then(
        (res) => res.json() as Promise<{ ok?: boolean; summary?: RatingSummary; guide?: string }>,
      )
      .then((data) => {
        if (!data.ok || !data.summary) return;
        setSummary(data.summary);
        setGuide(data.guide ?? "");
      })
      .catch(() => undefined);
  }, [industry, sizeId, purpose]);
  // 처음 열 때·고른 조건이 바뀔 때 (응답이 오면 채운다)
  useEffect(loadSummary, [loadSummary]);
  const refreshSummary = () => {
    if (summaryTimer.current) window.clearTimeout(summaryTimer.current);
    summaryTimer.current = window.setTimeout(loadSummary, 1500);
  };

  const patch = (key: number, fn: (b: Batch) => Batch) =>
    setBatches((list) => list.map((b) => (b.key === key ? fn(b) : b)));

  async function make() {
    const key = ++seq.current;
    const ind = industry;
    const pur = purpose;
    const sz = sizeId;
    setBatches((list) =>
      [
        {
          key,
          industry: ind,
          purpose: pur,
          sizeId: sz,
          status: "loading" as const,
          title: "",
          drafts: [],
        },
        ...list,
      ].slice(0, 6),
    );
    const ex = exampleFor(ind, pur);
    const shop: ShopInput = {
      ...EMPTY_SHOP,
      name: ex.name,
      phone: "02-123-4567",
      benefit: ex.benefit,
      period: ex.period,
      menus: ex.menuName ? [{ name: ex.menuName, price: ex.menuPrice }] : EMPTY_SHOP.menus,
    };
    const text = briefText(shop, { ...EMPTY_BRIEF, industry: ind, content: ex.content }, pur, sz);
    const r = await callAnalyze(
      text,
      `용도: ${JSON.stringify(pur)}\n크기: ${JSON.stringify([sz])}`,
      [],
      [],
      { industry: ind, size: sz, purpose: pur },
    );
    if (r.kind !== "ok")
      return patch(key, (b) => ({
        ...b,
        status: "error",
        message: r.kind === "off" ? "AI 가 연결되지 않았어요." : r.message,
      }));
    const plans = (r.result.layouts ?? [])
      .map((x) => normalizePlan(x, STYLE_IDS, TREND_IDS))
      .filter((x): x is LayoutPlan => Boolean(x))
      .slice(0, 4);
    if (plans.length < 2)
      return patch(key, (b) => ({
        ...b,
        status: "error",
        message: "설계가 오지 않았어요. 다시 뽑아 주세요.",
      }));
    const opt = {
      ...DEFAULT_OPTIONS,
      purpose: pur,
      tone: r.result.design.tone,
      mood: r.result.design.mood,
      sizes: [sz],
    };
    const content = buildContent(
      { ...mergeAi(shop, r.result.shop), photo: null },
      opt,
      0,
      new Date(),
      r.result.copy,
      r.result.shop.address ?? "",
      0,
    );
    const size = BANNER_SIZES.find((b) => b.id === sz) ?? BANNER_SIZES[0];
    // 글자부터 바로 보여 주고, 3D 그림은 그려지는 대로 한 장씩 채운다. 재는 코드(measure.ts)는 그림 없이 장면 설계로 바로 잰다
    const scenes = plans.map((plan, i) =>
      buildScene(plan, content, size, { industry: ind, variant: i }),
    );
    patch(key, (b) => ({
      ...b,
      status: "done",
      title: content.title.replace(/\n/g, " "),
      drafts: plans.map((plan, i) => {
        const out = composeFree(plan, content, size, null, null, null, false, { src: null });
        return {
          plan,
          item: { size, ...out },
          measure: measureDesign(scenes[i], out.layers, size),
        };
      }),
    }));
    if (!canRender3d()) return;
    for (const [i, plan] of plans.entries()) {
      const got = await renderSceneBoxes(scenes[i]).catch(() => null);
      if (!got) continue;
      // 그린 뒤에는 3D 물체의 실제 네모로 다시 잰다
      const out = composeFree(plan, content, size, null, null, null, false, { src: got.src });
      patch(key, (b) => ({
        ...b,
        drafts: b.drafts.map((d, j) =>
          j === i
            ? {
                ...d,
                item: { size, ...out },
                measure: measureDesign(scenes[i], out.layers, size, got.boxes),
              }
            : d,
        ),
      }));
    }
  }

  /** 시안마다 저장을 차례로 (빨리 연달아 눌러도 첫 저장의 문서를 이어서 고친다) */
  const chains = useRef(new Map<string, Promise<{ id?: string; ok: boolean }>>());
  async function rate(b: Batch, i: number, next: Pick<Rating, "good" | "reasons" | "memo">) {
    const k = `${b.key}-${i}`;
    const set = (r: Rating) =>
      patch(b.key, (x) => ({
        ...x,
        drafts: x.drafts.map((d, j) =>
          j === i ? { ...d, rating: { ...r, id: r.id ?? d.rating?.id } } : d,
        ),
      }));
    set({ ...next, saving: true });
    const prev = chains.current.get(k) ?? Promise.resolve({ id: b.drafts[i].rating?.id, ok: true });
    const job = prev.then(async ({ id }) => {
      const res = await fetch("/api/admin/ratings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id,
          industry: b.industry,
          purpose: b.purpose,
          sizeId: b.sizeId,
          variant: i,
          ...next,
          plan: b.drafts[i].plan,
          font: "bagel",
          title: b.title.slice(0, 80),
          measure: b.drafts[i].measure.counts,
        }),
      }).catch(() => null);
      const data = (await res?.json().catch(() => null)) as { ok?: boolean; id?: string } | null;
      return { id: data?.id ?? id, ok: Boolean(data?.ok) };
    });
    chains.current.set(k, job);
    const done = await job;
    // 더 늦게 누른 저장이 있으면 그쪽이 화면을 고친다
    if (chains.current.get(k) !== job) return;
    set({ ...next, id: done.id, failed: !done.ok });
    if (done.ok) refreshSummary();
  }

  const chips = <T extends string>(
    items: readonly { id: T; label: string }[],
    value: T,
    onPick: (v: T) => void,
    name: string,
  ) => (
    <div>
      <p className="mb-2 text-sm font-bold text-ink">{name}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={name}>
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            onClick={() => onPick(it.id)}
            aria-pressed={value === it.id}
            className={`press h-9 rounded-btn border px-3 text-sm ${value === it.id ? "border-ink bg-ink font-medium text-white" : "border-line text-body hover:border-ink"}`}
          >
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
  const busy = batches.some((b) => b.status === "loading");

  return (
    <div className="space-y-10">
      <section className="space-y-5 rounded-card border border-line p-5">
        {chips(INDUSTRIES, industry, setIndustry, "업종")}
        {chips(PURPOSES, purpose, setPurpose, "알릴 것")}
        {chips(RATE_SIZES, sizeId, setSizeId, "크기")}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void make()}
            disabled={busy}
            className="press inline-flex h-11 items-center gap-2 rounded-btn bg-brand-700 px-6 text-base font-bold text-white hover:bg-brand-800 disabled:bg-brand-300"
          >
            {busy && (
              <span
                className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden
              />
            )}
            시안 뽑기
          </button>
          <span className="text-sm text-muted">한 번에 시안 4장 · 약 70원</span>
        </div>
      </section>

      {summary && <Summary s={summary} />}

      <details className="rounded-card border border-line-soft px-4 py-3">
        <summary className="cursor-pointer text-sm font-bold text-ink">
          만들기에 반영되는 내용 · {label(INDUSTRIES, industry)} · {label(RATE_SIZES, sizeId)} ·{" "}
          {label(PURPOSES, purpose)}
        </summary>
        <pre className="mt-3 whitespace-pre-wrap break-keep font-sans text-sm leading-relaxed text-body">
          {guide || "아직 반영되는 내용이 없어요. 이 업종 평가가 3개 이상 쌓이면 여기에 보여요."}
        </pre>
      </details>

      {batches.map((b) => (
        <section key={b.key} className="space-y-4 border-t border-line-soft pt-8">
          <h2 className="text-lg font-bold">
            {label(INDUSTRIES, b.industry)} · {label(PURPOSES, b.purpose)} ·{" "}
            {label(RATE_SIZES, b.sizeId)}
            {b.title && <span className="ml-2 text-sm font-medium text-muted">{b.title}</span>}
          </h2>
          {b.status === "loading" && <p className="text-sm text-muted">시안 만드는 중…</p>}
          {b.status === "error" && <p className="text-sm text-danger">{b.message}</p>}
          {b.status === "done" && (
            <div
              className={`grid gap-4 ${b.sizeId === "banner3000" ? "md:grid-cols-2" : "grid-cols-2 lg:grid-cols-4"}`}
            >
              {b.drafts.map((d, i) => (
                <DraftCard
                  key={i}
                  n={i + 1}
                  draft={d}
                  fontFamily={fontFamily}
                  tick={tick}
                  maxH={b.sizeId === "xbanner" ? 560 : 380}
                  onRate={(next) => void rate(b, i, next)}
                />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

function DraftCard({
  n,
  draft,
  fontFamily,
  tick,
  maxH,
  onRate,
}: {
  n: number;
  draft: Draft;
  fontFamily: string;
  tick: number;
  maxH: number;
  onRate: (r: Pick<Rating, "good" | "reasons" | "memo">) => void;
}) {
  const r = draft.rating;
  const [memo, setMemo] = useState(r?.memo ?? "");
  const [boxes, setBoxes] = useState(false);
  const ms = draft.measure;
  const item = boxes
    ? { ...draft.item, layers: [...draft.item.layers, ...overlay(ms, draft.item.size.width)] }
    : draft.item;
  const btn = (on: boolean) =>
    `press h-10 flex-1 rounded-btn border text-sm font-medium ${on ? "border-ink bg-ink text-white" : "border-line text-body hover:border-ink"}`;
  return (
    <div className="min-w-0 space-y-2">
      <div className="pointer-events-none overflow-hidden rounded-card border border-line bg-subtle p-2">
        <LiveCanvas
          key={tick}
          item={item}
          fontFamily={fontFamily}
          maxH={maxH}
          onChange={() => {}}
        />
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={ms.ok ? "font-medium text-ink" : "font-medium text-danger"}>
          잰 결과 · {measureLine(ms)}
        </span>
        <button
          type="button"
          aria-pressed={boxes}
          onClick={() => setBoxes((v) => !v)}
          className="press shrink-0 rounded-btn border border-line px-2 py-1 text-muted hover:border-ink"
        >
          {boxes ? "네모 숨기기" : "네모 보기"}
        </button>
      </div>
      {!ms.ok && (
        <ul className="space-y-0.5 text-xs leading-relaxed text-body">
          {ms.issues.slice(0, 6).map((it, i) => (
            <li key={i} className="break-keep">
              {issueText(it)}
            </li>
          ))}
          {ms.issues.length > 6 && <li className="text-muted">외 {ms.issues.length - 6}개</li>}
        </ul>
      )}
      <p className="text-xs text-muted">
        시안 {n} · {draft.plan.direction}
        {draft.plan.hero ? ` · ${draft.plan.hero}` : ""}
        {draft.plan.compose ? ` · ${draft.plan.compose}` : ""}
        {r?.saving ? " · 저장 중" : r?.failed ? " · 저장 못 함" : r?.id ? " · 저장됨" : ""}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          aria-pressed={r?.good === true}
          onClick={() => onRate({ good: true, reasons: [], memo })}
          className={btn(r?.good === true)}
        >
          좋음
        </button>
        <button
          type="button"
          aria-pressed={r?.good === false}
          onClick={() => onRate({ good: false, reasons: r?.good === false ? r.reasons : [], memo })}
          className={btn(r?.good === false)}
        >
          별로
        </button>
      </div>
      {r?.good === false && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={`시안 ${n} 별로인 이유`}>
            {RATE_REASONS.map((x) => {
              const on = r.reasons.includes(x.id);
              return (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    onRate({
                      good: false,
                      reasons: on ? r.reasons.filter((y) => y !== x.id) : [...r.reasons, x.id],
                      memo,
                    })
                  }
                  className={`press h-8 rounded-btn border px-2.5 text-xs ${on ? "border-ink bg-ink text-white" : "border-line text-body hover:border-ink"}`}
                >
                  {x.label}
                </button>
              );
            })}
          </div>
          <input
            value={memo}
            maxLength={200}
            onChange={(e) => setMemo(e.target.value)}
            onBlur={() =>
              memo.trim() !== (r.memo ?? "").trim() &&
              onRate({ good: false, reasons: r.reasons, memo: memo.trim() })
            }
            placeholder="메모"
            aria-label={`시안 ${n} 메모`}
            className="h-9 w-full rounded-btn border border-line bg-white px-3 text-sm outline-none focus:border-2 focus:border-ink"
          />
        </div>
      )}
    </div>
  );
}

/** 잰 네모를 시안 위에 겹쳐 보기: 입체 = 파랑, 평면 = 초록, 문제에 걸린 것 = 빨강 */
function overlay(ms: Measure, W: number): Layer[] {
  const bad = new Set(ms.issues.flatMap((i) => [i.a, i.b ?? ""]));
  const sw = Math.max(3, Math.round(W / 360));
  return ms.boxes.map((b, i) => ({
    id: `mz-${i}`,
    kind: "rect",
    x: Math.round(b.box.x),
    y: Math.round(b.box.y),
    width: Math.max(1, Math.round(b.box.w)),
    height: Math.max(1, Math.round(b.box.h)),
    fill: "rgba(0,0,0,0)",
    stroke: bad.has(b.name) ? "#e11d48" : b.from === "3d" ? "#2563eb" : "#16a34a",
    strokeWidth: bad.has(b.name) ? sw * 2 : sw,
    dash: b.from === "flat" && !bad.has(b.name) ? [sw * 3, sw * 2] : undefined,
  }));
}

function Summary({ s }: { s: RatingSummary }) {
  const pct = (good: number, total: number) =>
    total ? `${Math.round((good / total) * 100)}%` : "–";
  const top = (reasons: Record<string, number>) =>
    Object.entries(reasons)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([id, n]) => `${RATE_REASONS.find((x) => x.id === id)?.label ?? id} ${n}`)
      .join(" · ") || "–";
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold">
        평가 {s.total.toLocaleString("ko-KR")}개{" "}
        <span className="ml-1 text-sm font-medium text-muted">좋음 {pct(s.good, s.total)}</span>
      </h2>
      {s.agree.pass + s.agree.fail > 0 && (
        <p className="text-sm text-body">
          재는 코드와 평가 · 통과 {s.agree.pass}개 중 좋음 {pct(s.agree.passGood, s.agree.pass)} ·
          문제 잡힌 {s.agree.fail}개 중 별로 {pct(s.agree.failBad, s.agree.fail)} · 겹침 잡힌{" "}
          {s.agree.overlap}개 중 &ldquo;겹침&rdquo; 이유{" "}
          {pct(s.agree.overlapAgree, s.agree.overlap)}
        </p>
      )}
      {s.byIndustry.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th className="py-2 font-medium">업종</th>
                <th className="py-2 font-medium">평가</th>
                <th className="py-2 font-medium">좋음</th>
                <th className="py-2 font-medium">별로인 이유 (많은 순)</th>
              </tr>
            </thead>
            <tbody>
              {s.byIndustry.map((r) => (
                <tr key={r.industry} className="border-b border-line-soft">
                  <td className="py-2">{label(INDUSTRIES, r.industry as IndustryId)}</td>
                  <td className="py-2 tabular-nums">{r.total}</td>
                  <td className="py-2 tabular-nums">{pct(r.good, r.total)}</td>
                  <td className="py-2 text-body">{top(r.reasons)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
