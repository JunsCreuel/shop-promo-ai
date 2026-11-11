"use client";

import { useEffect, useMemo, useState } from "react";
import { BANNER_SIZES } from "../banner-editor/templates";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "../banner-editor/fonts";
import { LiveCanvas } from "../auto-banner/LiveCanvas";
import { composeFree } from "../auto-banner/composeFree";
import type { SetItem } from "../auto-banner/compose";
import type { Content } from "../auto-banner/copy";
import type { LayoutPlan } from "../auto-banner/layoutPlan";
import { INDUSTRIES } from "../auto-banner/brief";
import { buildScene, type SceneFont } from "../scene3d/spec";
import { renderScene } from "../scene3d/render";

/**
 * 3D 마무리 렌더 시험 (관리자만, 2026-11-12). 브라우저가 그린 3D 밑그림(X배너 윗부분)을 이미지 AI 가 고급 3D 렌더로 다시 그리고,
 * 그 위에 가격·전화 같은 정보를 평면 글자로 얹어 완성된 배너 모습으로 비교한다. 결과는 저장하지 않는다.
 * 봐야 할 것: ① 한글·숫자가 밑그림과 똑같은지 ② 재질·조명이 상용 배너 수준인지 ③ 배치가 밑그림에서 벗어나지 않았는지.
 */

type Result = { model: string; label: string; images: string[]; error?: string };
const INPUT = "h-11 w-full rounded-btn border border-line bg-white px-3 text-sm outline-none focus:border-2 focus:border-ink";
const SIZE = BANNER_SIZES[0];
/** AI 에 보내는 윗부분 (9:16) */
const KV_H = Math.round((SIZE.width * 16) / 9);
const MODELS = [
  { id: "seedream", label: "Seedream 4.5", won: 56 },
  { id: "nanoPro", label: "Nano Banana Pro", won: 210 },
] as const;
const STYLES = [
  { id: "balloon", label: "풍선처럼 부푼" },
  { id: "glossy", label: "매끈한 플라스틱" },
  { id: "clay", label: "부드러운 무광" },
] as const;
const FONTS: { id: SceneFont; label: string }[] = [
  { id: "bubble", label: "말랑한" },
  { id: "heavy", label: "블랙 굵은" },
  { id: "display", label: "각진" },
];
const BASE = { direction: "info_rich", photoStyle: "trend_event", photo: "none", photoShare: 40, titleSize: "l", titleAlign: "center", titleStyle: "accent_line2", blocks: ["label", "checklist", "prices", "period", "contact_band"], decor: "none" } as const;
const PALETTES: { label: string; plan: Pick<LayoutPlan, "bg" | "bg2" | "ink" | "accent" | "onAccent"> }[] = [
  { label: "크림 · 코랄", plan: { bg: "#fff5ec", bg2: "#ffd3bf", ink: "#3a1c14", accent: "#ff6547", onAccent: "#ffffff" } },
  { label: "남색 · 라임", plan: { bg: "#182050", bg2: "#0c1024", ink: "#ffffff", accent: "#c6ff3a", onAccent: "#0c1024" } },
  { label: "먹색 · 금", plan: { bg: "#1a1410", bg2: "#0f0c0a", ink: "#ffffff", accent: "#f2b544", onAccent: "#1a1410" } },
  { label: "하늘 · 청록", plan: { bg: "#f4f7fb", bg2: "#dbe8f7", ink: "#13294b", accent: "#1aa39f", onAccent: "#ffffff" } },
];

const lines = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);
const image = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => no(new Error("image"));
    im.src = src;
  });
function backdrop(g: CanvasRenderingContext2D, plan: LayoutPlan, h: number) {
  const grad = g.createLinearGradient(0, 0, 0, SIZE.height);
  grad.addColorStop(0, plan.bg);
  grad.addColorStop(1, plan.bg2);
  g.fillStyle = grad;
  g.fillRect(0, 0, SIZE.width, h);
}
/** 배경 + 3D 장면의 윗부분만 잘라 AI 에 보낼 그림으로 */
async function keyVisual(scene: string, plan: LayoutPlan): Promise<string> {
  const c = document.createElement("canvas");
  c.width = SIZE.width;
  c.height = KV_H;
  const g = c.getContext("2d")!;
  backdrop(g, plan, KV_H);
  g.drawImage(await image(scene), 0, 0);
  return c.toDataURL("image/jpeg", 0.92);
}
/** AI 가 그린 윗부분을 배너 전체 바탕에 얹는다 (아래쪽은 서서히 사라지게 해서 정보 칸 배경과 이어지게) */
async function merge(ai: string, plan: LayoutPlan): Promise<string> {
  const top = document.createElement("canvas");
  top.width = SIZE.width;
  top.height = KV_H;
  const t = top.getContext("2d")!;
  t.drawImage(await image(ai), 0, 0, SIZE.width, KV_H);
  t.globalCompositeOperation = "destination-in";
  const fade = t.createLinearGradient(0, 0, 0, KV_H);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(0.92, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  t.fillStyle = fade;
  t.fillRect(0, 0, SIZE.width, KV_H);
  const c = document.createElement("canvas");
  c.width = SIZE.width;
  c.height = SIZE.height;
  const g = c.getContext("2d")!;
  backdrop(g, plan, SIZE.height);
  g.drawImage(top, 0, 0);
  return c.toDataURL("image/jpeg", 0.92);
}

export function FinishLab() {
  const [b, setB] = useState({
    shop: "라온 에스테틱",
    label: "AUTUMN EVENT",
    title: "가을 피부\n수분 충전",
    offer: "첫 방문 20% 할인",
    points: "1인 프라이빗 룸\n100% 예약제",
    menus: "수분 집중 관리 70000\n리프팅 케어 90000",
    period: "11.1 — 11.30",
    phone: "051-123-4567",
  });
  const [industry, setIndustry] = useState<string>("skin");
  const [pal, setPal] = useState(0);
  const [font, setFont] = useState<SceneFont>("bubble");
  const [variant, setVariant] = useState(0);
  const [style, setStyle] = useState<(typeof STYLES)[number]["id"]>("balloon");
  const [models, setModels] = useState<string[]>(["seedream", "nanoPro"]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [scene, setScene] = useState<{ key: string; src: string } | null>(null);
  const [results, setResults] = useState<(Result & { merged: string[] })[]>([]);
  const [prompt, setPrompt] = useState("");
  // 이 화면은 브라우저에서만 그려지므로(FinishLabLoader) 처음부터 캔버스 글꼴 이름을 읽을 수 있다
  const [fontFamily] = useState(() => canvasSansFamily());
  const [tick, setTick] = useState(0);

  const plan: LayoutPlan = useMemo(() => ({ ...BASE, ...PALETTES[pal].plan, titleFont: font, blocks: [...BASE.blocks] }), [pal, font]);
  const content: Content = useMemo(
    () => ({
      label: b.label,
      title: lines(b.title).slice(0, 3).join("\n"),
      offer: b.offer.trim() || undefined,
      points: lines(b.points).slice(0, 4),
      menus: lines(b.menus).slice(0, 4).map((l) => {
        const m = /^(.*?)[\s:]+([\d,]+)\s*원?$/.exec(l);
        // 만들기 화면과 같은 모양(70,000원)으로 넘겨야 "7만원"으로 줄여 그린다
        return m ? { name: m[1].trim(), price: `${Number(m[2].replace(/,/g, "")).toLocaleString("ko-KR")}원` } : { name: l, price: "" };
      }),
      period: b.period.trim() || undefined,
      name: b.shop.trim(),
      phone: b.phone.trim(),
      footer: "",
    }),
    [b],
  );
  const spec = useMemo(() => buildScene(plan, content, SIZE, { industry, variant, font }), [plan, content, industry, variant, font]);
  const key = useMemo(() => JSON.stringify(spec), [spec]);

  // 캔버스 글꼴
  useEffect(() => {
    void Promise.all([loadCanvasSans(fontFamily), loadFontFor("gothic", "700", "가A1"), loadFontFor("gothic", "800", "가A1"), loadFontFor("display", "400", "가A1")]).then(() => setTick((n) => n + 1));
  }, [fontFamily]);
  // 밑그림은 입력이 바뀌면 바로 다시 그린다 (크레딧·AI 없음)
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => {
      void renderScene(spec)
        .then((src) => alive && setScene({ key, src }))
        .catch(() => alive && setMsg("이 기기에서는 3D 를 그리지 못해요."));
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [spec, key]);

  const banner = (src: string | null): SetItem => ({ size: SIZE, ...composeFree(plan, content, SIZE, null, null, null, false, { src }) });
  const cost = MODELS.filter((m) => models.includes(m.id)).reduce((n, m) => n + m.won, 0);

  async function run() {
    if (!scene || scene.key !== key) return;
    setBusy(true);
    setMsg(null);
    setResults([]);
    try {
      const texts = spec.items.flatMap((i) => (i.kind === "text" ? [i.text] : []));
      const res = await fetch("/api/admin/lab", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "finish", image: await keyVisual(scene.src, plan), texts, style, industry: INDUSTRIES.find((i) => i.id === industry)?.label ?? "", models }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; results?: Result[]; prompt?: string; message?: string } | null;
      if (!res.ok || !data?.ok) return setMsg(data?.message ?? "만들지 못했어요.");
      setResults(await Promise.all((data.results ?? []).map(async (r) => ({ ...r, merged: await Promise.all(r.images.map((im) => merge(im, plan))) }))));
      setPrompt(data.prompt ?? "");
    } catch {
      setMsg("연결이 끊겼어요.");
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof typeof b, label: string, multi = false) => (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-ink">{label}</span>
      {multi ? (
        <textarea value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value })} rows={2} className="w-full rounded-btn border border-line bg-white px-3 py-2 text-sm outline-none focus:border-2 focus:border-ink" />
      ) : (
        <input value={b[k]} onChange={(e) => setB({ ...b, [k]: e.target.value })} className={INPUT} />
      )}
    </label>
  );
  const chips = <T extends string | number>(items: readonly { id: T; label: string }[], value: T, onPick: (v: T) => void, label: string) => (
    <div>
      <span className="mb-1 block text-xs font-bold text-ink">{label}</span>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {items.map((it) => (
          <button key={String(it.id)} type="button" onClick={() => onPick(it.id)} aria-pressed={value === it.id} className={`press h-9 rounded-full border px-3 text-sm ${value === it.id ? "border-ink bg-ink text-white" : "border-line"}`}>
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
  const card = (title: string, item: SetItem, raw?: string) => (
    <div className="min-w-0">
      <p className="mb-2 text-sm font-bold text-ink">{title}</p>
      <div className="pointer-events-none overflow-hidden rounded-card border border-line bg-subtle p-2">
        <LiveCanvas key={`${title}-${tick}`} item={item} fontFamily={fontFamily} maxH={900} onChange={() => {}} />
      </div>
      {raw && (
        <a href={raw} download={`${title}.jpg`} className="mt-2 inline-block text-sm font-medium text-brand-700 underline">
          AI 가 그린 윗부분만 보기
        </a>
      )}
    </div>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
      <div className="space-y-3">
        {field("title", "제목 (줄마다 한 줄, 입체 글자)", true)}
        {field("offer", "혜택 (숫자가 있으면 입체 숫자)")}
        {field("shop", "가게 이름")}
        {field("label", "영문 머리글")}
        {field("points", "장점 (줄마다 하나)", true)}
        {field("menus", "메뉴 가격 (줄마다: 이름 숫자)", true)}
        {field("period", "기간")}
        {field("phone", "전화")}
        {chips(INDUSTRIES, industry, setIndustry, "업종 (소품)")}
        {chips(PALETTES.map((p, i) => ({ id: i, label: p.label })), pal, setPal, "색")}
        {chips(FONTS, font, setFont, "제목 글꼴")}
        {chips([{ id: 0, label: "원판 배지" }, { id: 1, label: "떠 있는 숫자" }], variant, setVariant, "구성")}
        {chips(STYLES, style, setStyle, "마무리 재질")}
        <div className="flex flex-wrap gap-2">
          {MODELS.map((m) => {
            const on = models.includes(m.id);
            return (
              <button key={m.id} type="button" onClick={() => setModels(on ? models.filter((x) => x !== m.id) : [...models, m.id])} aria-pressed={on} className={`press h-9 rounded-full border px-3 text-sm ${on ? "border-brand-700 bg-brand-50 text-brand-800" : "border-line"}`}>
                {m.label} · 약 {m.won}원
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => void run()} disabled={busy || !models.length || !scene || scene.key !== key} className="press h-12 w-full rounded-full bg-brand-700 font-bold text-white disabled:bg-brand-300">
          {busy ? "그리는 중… (1~2분)" : `마무리 렌더 · 약 ${cost}원`}
        </button>
        {msg && <p className="text-sm text-danger" role="alert">{msg}</p>}
      </div>

      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {card("밑그림 (코드)", banner(scene?.key === key ? scene.src : null))}
          {results.flatMap((r) => r.merged.map((m, i) => <div key={`${r.model}-${i}`}>{card(r.label, banner(m), r.images[i])}</div>))}
        </div>
        {results.filter((r) => r.error).map((r) => (
          <p key={r.model} className="text-sm text-danger">
            {r.label}: {r.error}
          </p>
        ))}
        {prompt && (
          <details className="rounded-card border border-line-soft p-4 text-xs text-muted">
            <summary className="cursor-pointer text-sm font-medium text-ink">보낸 지시문</summary>
            <pre className="mt-3 whitespace-pre-wrap">{prompt}</pre>
          </details>
        )}
      </div>
    </div>
  );
}
