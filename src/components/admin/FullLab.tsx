"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { drawCraft, type CraftAssets } from "./craftDraw";
import {
  DRAFT_FONT,
  DRAFT_LAYOUTS,
  DRAFT_LAYOUT_IDS,
  DRAFT_PALETTES,
  FULL_LOOKS,
  FULL_LOOK_LABELS,
  PHOTO_LOOKS,
  draftMissing,
  draftTexts,
  layoutDraft,
  type DraftAspect,
  type DraftInput,
  type DraftLayout,
  type DraftOp,
  type DraftPaletteId,
  type FullLook,
} from "./fullDraft";
import { FULL_PRESETS, type FullPreset } from "./fullPresets";
import { drawOps, loadDraftFonts } from "./draftCanvas";
import { INDUSTRIES, type IndustryId } from "@/components/auto-banner/brief";
import { situationsFor } from "@/components/auto-banner/situations";
import { TELL_LABEL, flagged, type Tell } from "@/lib/auto/tells";

/** 올린 사진을 긴 변 2000px JPEG 로 줄인다 (서버 한도 안으로) */
async function shrinkPhoto(url: string): Promise<string | null> {
  const img = await loadImage(url);
  if (!img) return null;
  const s = Math.min(1, 2000 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.9);
}

/**
 * 전체 렌더 시험 (관리자만, 2026-11-17 사용자 지시 "코드 배치 말고 우리도 렌더 형식으로 한번 가 보자").
 * 세 가지를 나란히 본다: 평평한 밑그림(글자 내용·자리만) / 디자이너 기법으로 그린 배치(craftDraw, AI 호출 없음, 글자 항상 정확) /
 * 이미지 AI 가 밑그림 한 장 전체를 다시 그린 결과.
 * 그림 방향은 콜라주 하나 (2026-11-17 시험 뒤 사용자 "콜라주가 제일 퀄리티가 좋다, 나머지는 빼"). 색은 밑그림 색 묶음으로 고르고,
 * 업종 예시 8개(fullPresets)를 누르면 칸·색·비율·배치가 한 번에 채워진다. 배치는 여섯 가지 (fullDraft DRAFT_LAYOUTS).
 * 결과 아래에 그림에서 읽은 글자와 밑그림 대조 결과(빠진 글·새로 생긴 숫자)를 보여 준다. 저장하지 않는다.
 * 원가: 한 번 그릴 때 약 103원 (렌더 93 + 글자 읽기 10), 글자가 틀리면 한 번 더 그려 약 206원.
 */

type Result = {
  image: string;
  tries: number;
  checked: boolean;
  textOk: boolean | null;
  seen: string[];
  missing: string[];
  extraNumbers: string[];
  priceIssues?: string[];
  tells?: Tell[];
  heroUsed?: string;
  readError?: string;
  prompt: string;
};
const INPUT =
  "h-11 w-full rounded-btn border border-line bg-white px-3 text-sm outline-none focus:border-2 focus:border-ink";
const AREA =
  "w-full rounded-btn border border-line bg-white px-3 py-2 text-sm outline-none focus:border-2 focus:border-ink";
const PALETTE_IDS = Object.keys(DRAFT_PALETTES) as DraftPaletteId[];
const chip = (on: boolean) =>
  `h-11 rounded-btn border px-4 text-sm ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`;

/** 기법 배치에 쓰는 그림: 주인공(투명 배경) · 글자 안에 채울 사진. 안 고르면 우리 예시 그림 */
const SAMPLE = { hero: "/lab/hero-cup.webp", fill: "/styles/directors_cut.jpg" };
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
const fileUrl = (f: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(f);
  });

export function FullLab() {
  const [d, setD] = useState<DraftInput>({
    shop: "라온 베이커리",
    label: "매일 아침 8시",
    headline: "갓 구운\n소금빵",
    points: "프랑스산 버터\n하루 60개 한정",
    price: "3,500원",
    was: "4,200원",
  });
  const [subject, setSubject] = useState(
    "나무 도마 위에 놓인 갓 구운 소금빵 두 개, 옆에 작은 버터 조각",
  );
  const [industry, setIndustry] = useState("bakery");
  // 손님 화면과 같은 업종 규칙 · 한 번만 그리기 (2026-11-28 P-017: 시험 장수를 정확히)
  const [industryId, setIndustryId] = useState<IndustryId | "">("");
  const [oneTry, setOneTry] = useState(false);
  // 손님 화면과 같은 상황 줄 (2026-11-28 P-018: 신메뉴 출시 컬러 블록의 가격 두 번을 시험 화면에서 그대로)
  const [situation, setSituation] = useState("");
  // 고쳐 그리기 (2026-11-28 P-018 C13): 지금 결과 그림 + 그때 글·비율을 넘겨, 글·비율만 바꾸고 장면·글꼴·배치는 그대로
  const [reviseOn, setReviseOn] = useState(false);
  const [lastRun, setLastRun] = useState<{
    image: string;
    texts: string[];
    aspect: DraftAspect;
  } | null>(null);
  const [palette, setPalette] = useState<DraftPaletteId>("cream");
  const [aspect, setAspect] = useState<DraftAspect>("1:1");
  const [layout, setLayout] = useState<DraftLayout>("left");
  const [preset, setPreset] = useState<string | null>(null);
  // 사진 조건 (2026-11-18): B 는 올린 사진
  const [look, setLook] = useState<FullLook>("now");
  const [photo, setPhoto] = useState<string | null>(null);
  // G 배경 큰 글자 (영어 한 단어)
  const [bigWord, setBigWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const craft = useRef<HTMLCanvasElement>(null);
  const [srcs, setSrcs] = useState(SAMPLE);
  const [assets, setAssets] = useState<CraftAssets>({ hero: null, fill: null });
  useEffect(() => {
    let alive = true;
    void Promise.all([loadImage(srcs.hero), loadImage(srcs.fill)]).then(
      ([hero, fill]) => alive && setAssets({ hero, fill }),
    );
    return () => {
      alive = false;
    };
  }, [srcs]);
  const pick = (k: "hero" | "fill") => (e: { target: HTMLInputElement }) => {
    const f = e.target.files?.[0];
    if (f)
      void fileUrl(f)
        .then((url) => setSrcs((p) => ({ ...p, [k]: url })))
        .catch(() => null);
  };

  const draw = useCallback(async () => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    // 글꼴을 받은 뒤에 그린다 (안 그러면 기본 글꼴로 재고 그려 자리가 어긋남)
    await loadDraftFonts(d);
    const measure = (t: string, size: number, weight: number) => {
      ctx.font = `${weight} ${size}px ${DRAFT_FONT}`;
      return ctx.measureText(t).width;
    };
    const colors = DRAFT_PALETTES[palette];
    const draft = layoutDraft(d, aspect, colors, measure, layout);
    c.width = draft.width;
    c.height = draft.height;
    drawOps(ctx, draft.ops);
    // 같은 입력을 디자이너 기법으로
    const cc = craft.current;
    const cctx = cc?.getContext("2d");
    if (cc && cctx) {
      cc.width = draft.width;
      cc.height = draft.height;
      drawCraft(cctx, d, aspect, colors, assets);
    }
  }, [d, aspect, palette, layout, assets]);
  useEffect(() => {
    void draw();
  }, [draw]);

  function applyPreset(p: FullPreset) {
    setPreset(p.id);
    setD(p.draft);
    setSubject(p.subject);
    setBigWord(p.bigWord);
    setIndustry(p.industry);
    setPalette(p.palette);
    setAspect(p.aspect);
    setLayout(p.layout);
    setResult(null);
    setMsg(null);
  }

  function pickPhoto(e: { target: HTMLInputElement }) {
    const f = e.target.files?.[0];
    if (f)
      void fileUrl(f)
        .then(shrinkPhoto)
        .then((url) => setPhoto(url))
        .catch(() => setMsg("사진을 읽지 못했어요."));
  }

  async function run() {
    const miss = draftMissing(d);
    if (miss.length) return setMsg(`${miss.join(", ")}을(를) 적어 주세요.`);
    if (look === "owner" && !photo) return setMsg("주인공으로 쓸 사진을 먼저 올려 주세요.");
    setBusy(true);
    setMsg(null);
    setResult(null);
    const revise = reviseOn && lastRun ? { revise: lastRun } : {};
    try {
      await draw();
      const image = canvas.current!.toDataURL("image/jpeg", 0.92);
      const extra = {
        ...(PHOTO_LOOKS.includes(look) && photo ? { photo } : {}),
        ...(look === "studio" ? { bigWord: bigWord.trim() } : {}),
      };
      const res = await fetch("/api/admin/lab", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "full",
          image,
          texts: draftTexts(d),
          art: "collage",
          aspect,
          layout,
          subject,
          industry,
          price: d.price.trim(),
          was: d.was.trim(),
          look,
          ...(industryId ? { industryId } : {}),
          ...(situation ? { situation } : {}),
          oneTry,
          ...revise,
          ...extra,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        ({ ok?: boolean; message?: string } & Partial<Result>) | null;
      if (!res.ok || !data?.ok || !data.image) return setMsg(data?.message ?? "만들지 못했어요.");
      setResult(data as Result);
      setLastRun({ image: data.image, texts: draftTexts(d), aspect });
    } catch {
      setMsg("연결이 끊겼습니다. 다시 시도해주세요");
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof DraftInput) => (e: { target: { value: string } }) =>
    setD((p) => ({ ...p, [k]: e.target.value }));
  const verdict = !result
    ? null
    : !result.checked
      ? `글자를 읽지 못해 대조하지 않음${result.readError ? ` (원인: ${result.readError})` : ""}`
      : result.textOk
        ? "글자·숫자 모두 밑그림과 같음"
        : "글자·숫자가 밑그림과 다름";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm text-muted">업종 예시</span>
        {FULL_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p)}
            aria-pressed={preset === p.id}
            className={chip(preset === p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="text-sm text-muted">
          가게 이름
          <input value={d.shop} onChange={set("shop")} maxLength={20} className={INPUT} />
        </label>
        <label className="text-sm text-muted">
          머리글 (선택)
          <input value={d.label} onChange={set("label")} maxLength={16} className={INPUT} />
        </label>
        <label className="text-sm text-muted">
          큰 제목 (두 줄까지)
          <textarea
            value={d.headline}
            onChange={set("headline")}
            rows={2}
            maxLength={30}
            className={AREA}
          />
        </label>
        <label className="text-sm text-muted">
          특징 (줄마다 하나, 두 줄까지)
          <textarea
            value={d.points}
            onChange={set("points")}
            rows={2}
            maxLength={40}
            className={AREA}
          />
        </label>
        <label className="text-sm text-muted">
          가격
          <input value={d.price} onChange={set("price")} maxLength={14} className={INPUT} />
        </label>
        <label className="text-sm text-muted">
          정가 (선택, 가운데 줄)
          <input value={d.was} onChange={set("was")} maxLength={14} className={INPUT} />
        </label>
        <label className="text-sm text-muted md:col-span-2">
          주인공으로 그릴 것
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={200}
            className={INPUT}
          />
        </label>
        <label className="text-sm text-muted">
          업종 (영어)
          <input
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            maxLength={60}
            className={INPUT}
          />
        </label>
        <label className="text-sm text-muted">
          업종 규칙
          <select
            value={industryId}
            onChange={(e) => {
              setIndustryId(e.target.value as IndustryId | "");
              setSituation("");
            }}
            className={INPUT}
          >
            <option value="">없음</option>
            {INDUSTRIES.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-muted">
          상황
          <select
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            disabled={!industryId}
            className={INPUT}
          >
            <option value="">없음</option>
            {situationsFor(industryId).map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={oneTry} onChange={(e) => setOneTry(e.target.checked)} />한
          번만 그리기
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={reviseOn}
            disabled={!lastRun}
            onChange={(e) => setReviseOn(e.target.checked)}
          />
          지금 결과를 고쳐 그리기 (글·비율만 바꿈)
        </label>
        <label className="text-sm text-muted">
          기법 배치: 주인공 그림 (투명 배경 PNG)
          <input
            type="file"
            accept="image/png,image/webp"
            onChange={pick("hero")}
            className="block text-sm text-ink"
          />
        </label>
        <label className="text-sm text-muted">
          기법 배치: 글자 안에 채울 사진
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={pick("fill")}
            className="block text-sm text-ink"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2 md:col-span-2">
          <span className="mr-1 text-sm text-muted">밑그림 색</span>
          {PALETTE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setPalette(id)}
              aria-label={id}
              aria-pressed={palette === id}
              title={id}
              className={`flex size-11 items-center justify-center rounded-full border-2 ${palette === id ? "border-ink" : "border-transparent"}`}
            >
              <span
                className="size-7 rounded-full border border-line"
                style={{
                  background: `linear-gradient(135deg, ${DRAFT_PALETTES[id].bg} 50%, ${DRAFT_PALETTES[id].band} 50%)`,
                }}
              />
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 md:col-span-2">
          <span className="mr-1 text-sm text-muted">배치</span>
          {DRAFT_LAYOUT_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setLayout(id)}
              aria-pressed={layout === id}
              className={chip(layout === id)}
            >
              {DRAFT_LAYOUTS[id]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2 md:col-span-2">
          {(["1:1", "4:5", "3:4", "16:9", "9:16"] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAspect(a)}
              className={chip(aspect === a)}
            >
              {a}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 md:col-span-2">
          <span className="mr-1 text-sm text-muted">사진 조건</span>
          {FULL_LOOKS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setLook(id)}
              aria-pressed={look === id}
              className={chip(look === id)}
            >
              {FULL_LOOK_LABELS[id]}
            </button>
          ))}
        </div>
        {look === "studio" && (
          <label className="text-sm text-muted md:col-span-2">
            배경 큰 글자 (영어 한 단어, 비우면 안 넣음)
            <input
              value={bigWord}
              onChange={(e) => setBigWord(e.target.value.replace(/[^A-Za-z]/g, "").toUpperCase())}
              maxLength={14}
              className={INPUT}
            />
          </label>
        )}
        {PHOTO_LOOKS.includes(look) && (
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <label className="text-sm text-muted">
              {look !== "owner"
                ? "실제 상품 사진 (선택, 넣으면 그 상품을 그대로 다시 그림 · 배경 지우기 약 25원)"
                : "주인공으로 쓸 진짜 사진 (서버가 배경을 지움, 약 25원)"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={pickPhoto}
                className="block text-sm text-ink"
              />
            </label>
            {/* eslint-disable-next-line @next/next/no-img-element -- 올린 사진 미리보기 (data URL, 저장하지 않음) */}
            {photo && (
              <img
                src={photo}
                alt="올린 사진"
                className="h-24 w-auto rounded-btn border border-line-soft"
              />
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void run()}
          disabled={busy}
          className="press h-11 rounded-btn bg-brand-700 px-6 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-60"
        >
          {busy ? "그리는 중… (1~2분)" : "전체 렌더 만들기"}
        </button>
        <span className="text-sm text-muted">약 103원, 글자가 틀려 다시 그리면 약 206원</span>
      </div>
      {msg && (
        <p role="alert" className="text-sm text-red-600">
          {msg}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <figure>
          <canvas ref={canvas} className="w-full rounded-card border border-line-soft" />
          <figcaption className="mt-2 text-sm text-muted">밑그림 (평평한 배치)</figcaption>
        </figure>
        <figure>
          <canvas ref={craft} className="w-full rounded-card border border-line-soft" />
          <figcaption className="mt-2 text-sm text-muted">
            기법 배치 (글자 안 사진 · 스티커 · 휜 글줄 · 손그림, AI 없음)
          </figcaption>
        </figure>
        <figure>
          {result ? (
            // eslint-disable-next-line @next/next/no-img-element -- 서버가 넘긴 data URL (저장하지 않음)
            <img
              src={result.image}
              alt="전체 렌더 결과"
              className="w-full rounded-card border border-line-soft"
            />
          ) : (
            <div className="flex aspect-square w-full items-center justify-center rounded-card border border-dashed border-line text-sm text-muted">
              {busy ? "그리는 중…" : "결과"}
            </div>
          )}
          <figcaption className="mt-2 text-sm text-muted">
            전체 렌더 (이미지 AI 가 다시 그림)
          </figcaption>
        </figure>
      </div>

      {result && (
        <div className="space-y-2 rounded-card border border-line-soft bg-white p-4 text-sm">
          <p className={`font-medium ${result.textOk === false ? "text-red-600" : "text-ink"}`}>
            {verdict} · {result.tries}번 그림
          </p>
          {result.heroUsed && (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- 주인공으로 넘긴 누끼 (data URL) */}
              <img
                src={result.heroUsed}
                alt="주인공으로 넘긴 사진"
                className="h-20 w-auto rounded-btn border border-line-soft bg-subtle"
              />
              <span className="text-muted">주인공으로 넘긴 사진 (누끼)</span>
            </div>
          )}
          {result.missing.length > 0 && (
            <p className="text-body">그림에 없는 글: {result.missing.join(" / ")}</p>
          )}
          {result.extraNumbers.length > 0 && (
            <p className="text-body">새로 생긴 숫자: {result.extraNumbers.join(", ")}</p>
          )}
          {(result.priceIssues?.length ?? 0) > 0 && (
            <p className="text-body">가격 줄·되풀이: {result.priceIssues!.join(" / ")}</p>
          )}
          {result.tells && (
            <p className={flagged(result.tells) ? "font-medium text-red-600" : "text-body"}>
              조잡한 신호:{" "}
              {result.tells.length ? result.tells.map((t) => TELL_LABEL[t]).join(" / ") : "없음"}
            </p>
          )}
          {result.seen.length > 0 && (
            <p className="text-muted">그림에서 읽은 글: {result.seen.join(" / ")}</p>
          )}
          <details>
            <summary className="cursor-pointer text-muted">보낸 지시문</summary>
            <pre className="mt-2 whitespace-pre-wrap text-xs text-muted">{result.prompt}</pre>
          </details>
        </div>
      )}
    </div>
  );
}
