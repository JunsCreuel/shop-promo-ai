"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BANNER_SIZES, exportPixels, screenPixels } from "../banner-editor/templates";
import { addWatermark } from "../banner-editor/watermark";
import { setDraft } from "../banner-editor/draft";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "../banner-editor/fonts";
import { DEFAULT_OPTIONS, EMPTY_SHOP, SIZE_SHORT, type AutoOptions, type MenuItem, type Purpose, type ShopInput } from "./options";
import { composeStyled, type SetItem } from "./compose";
import { buildContent, type AiCopy } from "./copy";
import { PALETTES, withAccent } from "./palettes";
import { STYLE_PRESETS, orientationOf, type StyleId } from "./presets";
import { EXAMPLES, moodFrom, parsePrompt, type Parsed } from "./parse";
import { useSiteList } from "@/components/content/SiteText";
import { clearPrompt, peekPrompt } from "./promptStore";
import { PromptBox } from "./PromptBox";
import { OptionsPanel } from "./OptionsPanel";
import { callAnalyze, callClarify, callCutout, callDesign, callHero, callImage, callResearch, photoData, researchBlock, shrinkForAi, sourceMessage, wantsResearch, type AiResult, type AiSource, type DesignHero, type ImageResponse, type MarketResearch } from "./aiClient";
import type { BannerSpec } from "./bannerSpec";
import { composeSpec } from "./specRender";
import { applyEdit, callEdit, callReview, withPhoto, type EditResult } from "./aiEdit";
import { LiveCanvas } from "./LiveCanvas";
import { Questions, outputSize, withAnswers, type Answer } from "./Questions";
import type { ClarifyQuestion } from "./aiClient";
import { loadDesign, saveDesign } from "./designsClient";
import type { Layer } from "../banner-editor/templates";
import { onCredits } from "./aiClient";
import { Icon } from "@/components/ui/Icon";
import { RecentWorks } from "@/components/layout/RecentWorks";
import { useSaveFiles } from "@/components/ui/saveFiles";
import { lookFromText, type PhotoLook } from "./looks";
import { CREDIT_COST, cardsAllowed, fmtCredits, researchAllowed, screenOnly, sizeAllowed, styleAllowed, watermarkOn, type CreditStatus } from "@/lib/credits/plans";

/**
 * 자동 제작 화면 (/create). 입력창 하나 + 조건 설정 → 고른 크기·스타일로 디자인 1장.
 * - AI 담당자(Claude, /api/auto/analyze)가 문장·가게 홈페이지·메뉴판 사진을 읽고 문구·스타일을 정한다.
 * - 가이드 스타일(presets.ts): AI 그림(fal.ai)을 바탕에 깔고 글씨를 얹는다 (모든 크기).
 * - 매장 배너형: AI 아트디렉터(/api/auto/design)가 블록 설계도를 만든다 (X배너 전용).
 * - 원장님이 조건 설정에서 직접 바꾼 값은 AI 가 덮어쓰지 않는다.
 * - 크레딧은 서버가 센다 (lib/credits). 새 디자인은 분석 때 200크레딧 + 첫 설계·첫 사진 쿠폰(ticket), 다시 만들기·말로 고치기는 따로.
 */

const INPUT = "h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-2 focus:border-ink";


type AiState = { status: "idle" | "loading" | "done" | "off" | "error"; message?: string; result?: AiResult; source?: AiSource };
type ResearchState = { status: "loading" | "done" | "locked" | "error"; message?: string; research?: MarketResearch } | null;

/** AI 가 찾은 값으로 채운다 (빈 값은 건드리지 않음) */
function mergeAi(prev: ShopInput, r: AiResult["shop"]): ShopInput {
  const next = { ...prev };
  for (const k of ["name", "intro", "phone", "benefit", "period"] as const) if (r[k].trim()) next[k] = r[k].trim();
  const menus = r.menus.filter((m) => m.name.trim()).map((m) => ({ name: m.name.trim(), price: m.price.trim() }));
  if (menus.length) next.menus = menus.slice(0, 8);
  return next;
}

/** 결과 한 장의 상태. 가이드 스타일은 그림만, 매장 배너형은 설계도 + 사진 */
type Result = {
  mode: "style" | "shop";
  style: StyleId;
  sizeId: string;
  status: "loading" | "done" | "error" | "off";
  message?: string;
  spec?: BannerSpec;
  hero?: DesignHero;
  photo?: string;
  /** 트렌디 배치용 누끼(배경 지운 주인공) 사진 */
  cutout?: string | null;
  /** AI 사진 시안 여러 장 (한 번에 4장, 고르면 photo 가 바뀜) · 고른 번호 · 시안별 누끼 */
  photos?: string[];
  pickPhoto?: number;
  /** 시안마다 스타일 (추천 스타일이면 시안 4장이 서로 다른 스타일) */
  draftStyles?: StyleId[];
  /** 시안 4장 중 하나를 골랐는지 (고르기 전에는 4장을 나란히 보여 준다) */
  picked?: boolean;
  cutouts?: Record<number, string | null>;
  photoStatus: "idle" | "loading" | "error" | "off";
  photoMsg?: string;
  /** 다시 만든 횟수 */
  regen: number;
  /** 새 디자인 쿠폰 (첫 설계·첫 사진은 크레딧을 더 쓰지 않음) */
  ticket?: string | null;
  /** 말로 고친 버전들 (원본은 위 값으로 그린다) */
  versions?: { item: SetItem; summary: string; manual?: boolean; review?: boolean; issues?: string[]; patch?: EditResult }[];
  /** AI 검수 상태 (새 디자인마다 한 번 자동, 그 뒤엔 버튼으로) */
  review?: "loading" | "done" | "error";
  reviewMsg?: string;
  /** 보고 있는 버전 (-1 이면 원본) */
  view?: number;
  editing?: boolean;
  editMsg?: string;
  /** 내 디자인에서 불러온 것 (원본·다시 만들기 없음) */
  loaded?: boolean;
};

const CHOSEN_LABEL: Partial<Record<keyof AutoOptions, string>> = { purpose: "용도", tone: "문구 말투", audience: "손님층", sizes: "크기", color: "주 색", preset: "디자인 스타일", look: "사진 느낌" };
/** 추천 스타일이 4개가 안 될 때 채우는 스타일 (사진형·트렌디형을 섞어 시안이 서로 달라 보이게) */
const DRAFT_FILL: StyleId[] = ["trend_event", "trend_clean", "directors_cut", "trend_pop", "opt_out_editorial", "trend_premium", "trend_soft"];
const DIRECTION: Record<Purpose, "photo" | "event" | "proof"> = { open: "photo", event: "event", welcome: "proof", price: "proof", holiday: "photo", membership: "proof" };

/** 사용자가 적은 값은 두고, 문장에서 새로 알아낸 값만 덮어쓴다 */
function mergeShop(prev: ShopInput, p: Parsed): ShopInput {
  const next = { ...prev };
  for (const [k, v] of Object.entries(p.shop)) if (v !== undefined && v !== "") (next as Record<string, unknown>)[k] = v;
  return next;
}

/** 크기는 하나만: 문장·AI 가 여러 개를 말해도 첫 번째만 쓴다 */
const one = (sizes: string[] | undefined) => (sizes?.length ? sizes.slice(0, 1) : undefined);

export default function AutoCreate({ initialName = "", initialCredits, initialDesignId }: { initialName?: string; initialCredits?: CreditStatus | null; initialDesignId?: string | null }) {
  const router = useRouter();
  // 첫 화면에서 넘어온 입력 (새로고침하면 없음)
  const [handoff] = useState(() => peekPrompt());
  const [first] = useState(() => (handoff?.go ? parsePrompt(handoff.text) : null));
  const [text, setText] = useState(handoff?.text ?? initialName);
  const [photos, setPhotos] = useState<string[]>(handoff?.photos ?? []);
  const [opt, setOpt] = useState<AutoOptions>(() => {
    const base = { ...DEFAULT_OPTIONS, ...(handoff?.opt ?? {}) };
    // 첫 화면에서 직접 고른 값이 문장보다 먼저
    const fromText = Object.fromEntries(Object.entries(first?.opt ?? {}).filter(([k]) => !handoff?.touched.includes(k as keyof AutoOptions)));
    const merged = { ...base, ...fromText };
    const sizes = one(merged.sizes) ?? DEFAULT_OPTIONS.sizes;
    // 요금제에서 못 쓰는 스타일·크기를 골라 왔으면 쓸 수 있는 것으로 바꾼다
    const plan = initialCredits && !initialCredits.unlimited ? initialCredits.plan : null;
    return {
      ...merged,
      sizes: plan && !sizeAllowed(plan, sizes[0]) ? ["xbanner"] : sizes,
      preset: plan && !styleAllowed(plan, merged.preset) ? "auto" : merged.preset,
    };
  });
  const [shop, setShop] = useState<ShopInput>(() => (first ? mergeShop(EMPTY_SHOP, first) : EMPTY_SHOP));
  const [parsed, setParsed] = useState<Parsed | null>(first);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [fontFamily] = useState(() => canvasSansFamily());
  const [fontsTick, setFontsTick] = useState(0);
  const [ai, setAi] = useState<AiState>({ status: "idle" });
  // 만들기 전 비서 질문 (빠진 것만 묻기)
  const [clarifyState, setClarify] = useState<{ status: "loading" } | { status: "ask"; questions: ClarifyQuestion[]; images: string[]; text: string } | null>(handoff?.go ? { status: "loading" } : null);
  const [menuImages, setMenuImages] = useState<string[]>([]);
  // 원장님이 조건 설정에서 직접 바꾼 항목 (AI 가 덮어쓰지 않음)
  const touched = useRef(new Set<keyof AutoOptions>(handoff?.touched ?? []));
  const req = useRef(0);
  const menuRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<Result | null>(null);
  // 내 디자인 자동 저장: 지금 디자인의 문서 id, 이미 올린 사진(data URL → 주소), 마지막으로 저장한 내용
  const designIdRef = useRef<string | null>(initialDesignId ?? null);
  const uploaded = useRef(new Map<string, string>());
  const lastSaved = useRef("");
  const snapshotRef = useRef<(() => string | null) | null>(null);
  // 결과 그림을 파일로 뽑는 함수 (다운로드 버튼)
  const exportRef = useRef<((opts?: { width?: number; mime?: "image/png" | "image/jpeg" }) => Promise<Blob | null>) | null>(null);
  const [downloading, setDownloading] = useState(false);
  const { save: saveImages, retry: saveRetry } = useSaveFiles();
  const [savedId, setSavedId] = useState<string | null>(null);
  const [credits, setCredits] = useState<{ balance: number | null; out: boolean }>({ balance: initialCredits && !initialCredits.unlimited ? initialCredits.balance : null, out: false });
  useEffect(() => onCredits((e) => setCredits("out" in e ? (c) => ({ ...c, out: true }) : { balance: e.balance, out: false })), []);
  // 비동기 응답 안에서 지금 올린 사진이 있는지 보려고
  const photosRef = useRef<string[]>(photos);
  const examples = useSiteList("examples", EXAMPLES);
  // 시장 조사 (요청 문장에 "평균 가격·주변 시세·다른 가게 참고"가 있을 때만, 스탠다드부터 200크레딧)
  const [research, setResearch] = useState<ResearchState>(null);
  const researchRef = useRef("");
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  /** 원장님이 직접 고른 조건을 AI 에게 알려 줄 글 */
  function chosenText(o: AutoOptions): string {
    const lines = [...touched.current].flatMap((k) => (CHOSEN_LABEL[k] ? [`${CHOSEN_LABEL[k]}: ${JSON.stringify(o[k])}`] : []));
    if (o.style.trim()) lines.unshift(`스타일: ${o.style.trim()}`);
    return lines.join("\n");
  }

  /** AI 결과로 조건을 채운다 (원장님이 직접 고른 항목은 그대로) */
  function mergeOpt(cur: AutoOptions, r: AiResult, ruleSizes: boolean): AutoOptions {
    const keep = (k: keyof AutoOptions) => touched.current.has(k);
    const sizes = r.design.sizes.filter((x) => BANNER_SIZES.some((b) => b.id === x));
    return {
      ...cur,
      purpose: keep("purpose") ? cur.purpose : r.design.purpose,
      tone: keep("tone") ? cur.tone : r.design.tone,
      audience: keep("audience") ? cur.audience : r.design.audience,
      mood: r.design.mood,
      sizes: keep("sizes") || ruleSizes || !sizes.length ? cur.sizes : sizes.slice(0, 1),
    };
  }

  /** 이번에 만들 크기·스타일 */
  function planOf(o: AutoOptions, r: AiResult | null): Pick<Result, "mode" | "style" | "sizeId"> {
    const sizeId = o.sizes[0] ?? "xbanner";
    const aiStyle = r?.design.styles.find((s) => s in STYLE_PRESETS) ?? "directors_cut";
    if (o.preset === "shop" && sizeId === "xbanner") return { mode: "shop", style: aiStyle, sizeId };
    return { mode: "style", style: o.preset === "auto" || o.preset === "shop" ? aiStyle : o.preset, sizeId };
  }

  async function runAi(t: string, o: AutoOptions, images: string[], ruleSizes: boolean, rule: Partial<ShopInput> = {}) {
    const id = ++req.current;
    designIdRef.current = null;
    setSavedId(null);
    setResult(null);
    setResearch(null);
    researchRef.current = "";
    if (wantsResearch(t)) {
      const plan = initialCredits && !initialCredits.unlimited ? initialCredits.plan : null;
      if (plan && !researchAllowed(plan)) setResearch({ status: "locked" });
      else {
        setResearch({ status: "loading" });
        const rr = await callResearch(t, { name: (rule.name ?? shop.name).trim(), category: "", address: "" });
        if (id !== req.current) return;
        if (rr.kind === "ok") {
          setResearch({ status: "done", research: rr.research });
          researchRef.current = researchBlock(rr.research);
        } else setResearch({ status: "error", message: rr.kind === "off" ? "시장 조사 기능이 아직 연결되지 않았어요." : rr.message });
      }
    }
    const material = researchRef.current ? `${t}\n\n${researchRef.current}` : t;
    // 사장님이 넣은 사진이 있으면 AI 가 그 사진 색감·분위기에 맞춰 고르게 같이 보낸다
    const own = photosRef.current[0] ? await photoData(photosRef.current[0], 1024, 0.8).catch(() => null) : null;
    if (id !== req.current) return;
    const r = await callAnalyze(material, chosenText(o), images, own ? [own] : []);
    if (id !== req.current) return; // 더 새 요청이 있음
    if (r.kind !== "ok") {
      setAi(r.kind === "off" ? { status: "off" } : { status: "error", message: r.message });
      // AI 담당자 없이도 고른 스타일 그림은 만든다
      const plan = planOf(o, null);
      if (plan.mode === "style") void start(id, { ...plan, status: "done", photoStatus: "idle", regen: 0 }, o);
      return;
    }
    const next = mergeOpt(o, r.result, ruleSizes);
    setShop((s) => mergeAi(s, r.result.shop));
    setOpt(next);
    setParsed((p) => p ?? { shop: {}, opt: {}, url: null, found: [] });
    setAi({ status: "done", result: r.result, source: r.source });
    const plan = planOf(next, r.result);
    void start(id, { ...plan, status: plan.mode === "shop" ? "loading" : "done", photoStatus: "idle", regen: 0, ticket: r.ticket }, next, r.result, rule);
  }

  /** 결과 한 장 만들기: 매장 배너형은 설계도 → 사진, 가이드 스타일은 그림 */
  async function start(id: number, base: Result, o: AutoOptions, r?: AiResult, rule: Partial<ShopInput> = {}) {
    setResult(base);
    if (base.mode === "style") return photosRef.current.length ? applyOwnPhoto(id, base, photosRef.current[0]) : makePhoto(id, base, o, r);
    if (!r) return;
    const pick = (a: string | undefined, b: string | undefined) => (a?.trim() ? a.trim() : (b ?? "").trim());
    const ruleMenus = (rule.menus ?? []).filter((m) => m.name.trim());
    const facts = {
      name: pick(r.shop.name, rule.name ?? shop.name),
      category: r.shop.category,
      intro: pick(r.shop.intro, rule.intro ?? shop.intro),
      phone: pick(r.shop.phone, rule.phone ?? shop.phone),
      benefit: pick(r.shop.benefit, rule.benefit ?? shop.benefit),
      period: pick(r.shop.period, rule.period ?? shop.period),
      menus: r.shop.menus.length ? r.shop.menus : ruleMenus,
    };
    const res = await callDesign(researchRef.current ? `${text}\n\n${researchRef.current}` : text, chosenText(o), facts, DIRECTION[o.purpose], base.ticket);
    if (id !== req.current) return;
    if (res.kind !== "ok") return setResult({ ...base, status: res.kind === "off" ? "off" : "error", message: res.kind === "error" ? res.message : undefined });
    const done: Result = { ...base, status: "done", spec: res.spec, hero: res.hero };
    setResult(done);
    // 사장님이 올린 사진이 있으면 그 사진을 쓴다 (AI 사진을 새로 만들지 않음)
    if (photosRef.current.length) void applyOwnPhoto(id, done, photosRef.current[0]);
    else void makePhoto(id, done, o, r);
  }

  /**
   * 사장님 사진을 배너 사진으로 넣는다. 저장해도 남게 data URL 로 바꾸고,
   * 트렌디 배치면 누끼도 만든다 (실패하면 원래 사진). 크레딧은 쓰지 않는다.
   */
  async function applyOwnPhoto(id: number, cur: Result, src: string) {
    const trend = cur.mode === "style" && Boolean(STYLE_PRESETS[cur.style].layout);
    setResult((x) => (x ? { ...x, photoStatus: "loading" } : x));
    const data = await photoData(src).catch(() => null);
    if (id !== req.current) return;
    if (!data) return setResult((x) => (x ? { ...x, photoStatus: "error", photoMsg: "넣은 사진을 읽지 못했어요." } : x));
    const cut = trend ? await callCutout(data) : null;
    if (id !== req.current) return;
    setResult((x) => (x ? { ...x, photo: data, cutout: cut, photos: undefined, cutouts: undefined, photoStatus: "idle" } : x));
  }

  /**
   * 사진 만들기. 새 디자인 첫 사진은 시안 4장: 추천 스타일이면 서로 다른 스타일 4개(스타일마다 사진 1장),
   * 직접 고른 스타일·매장 배너형이면 같은 디자인에 사진 4장 (새 디자인 쿠폰으로 4번까지 무료).
   * "사진 다시 만들기"는 고른 스타일로 한 번에 4장 (150크레딧).
   */
  async function makePhoto(id: number, cur: Result, o: AutoOptions, r?: AiResult | null) {
    setResult((x) => (x ? { ...x, photoStatus: "loading" } : x));
    const first = Boolean(cur.ticket) && cur.regen === 0;
    const size = BANNER_SIZES.find((b) => b.id === cur.sizeId) ?? BANNER_SIZES[0];
    const pal = withAccent(PALETTES[o.mood][0], o.color);
    const bg = typeof pal.bg === "string" ? pal.bg : pal.bg.from;
    // 트렌디 배치는 자기 바탕색에 맞춘 사진을 받는다 (사진 가장자리가 바탕과 어울리게)
    const colorsOf = (st: StyleId) => {
      const sc = STYLE_PRESETS[st].scheme;
      return sc ? [sc.bg, o.color ?? sc.accent] : [pal.accent, bg];
    };
    const shot = (st: StyleId, n: number) => callImage(st, orientationOf(size.width, size.height), r?.design.subject ?? "", colorsOf(st), o.mood, cur.ticket, r?.design.industry ?? "", true, o.look, n);
    let res: ImageResponse;
    let styles: StyleId[] | undefined;
    let cutouts: Record<number, string | null> | undefined;
    if (first) {
      const plan: StyleId[] =
        cur.mode === "style" && o.preset === "auto"
          ? [...new Set([cur.style, ...(r?.design.styles ?? []), ...DRAFT_FILL])].filter((st): st is StyleId => st in STYLE_PRESETS).slice(0, 4)
          : [cur.style, cur.style, cur.style, cur.style];
      const all = await Promise.all(plan.map((st) => (cur.mode === "shop" ? (cur.hero ? callHero(cur.hero, cur.ticket, o.look, 1) : Promise.resolve<ImageResponse>({ kind: "error", message: "" })) : shot(st, 1))));
      const ok = all.flatMap((x, i) => (x.kind === "ok" ? [{ image: x.image, cutout: x.cutout ?? null, style: plan[i] }] : []));
      res = ok.length ? { kind: "ok", image: ok[0].image, cutout: ok[0].cutout, images: ok.length > 1 ? ok.map((x) => x.image) : undefined } : all[0];
      if (ok.length > 1 && cur.mode === "style" && o.preset === "auto") styles = ok.map((x) => x.style);
      cutouts = Object.fromEntries(ok.map((x, i) => [i, x.cutout]));
    } else if (cur.mode === "shop") {
      if (!cur.hero) return;
      res = await callHero(cur.hero, cur.ticket, o.look, 4);
    } else res = await shot(cur.style, 4);
    if (id !== req.current) return;
    setResult((x) =>
      !x
        ? x
        : res.kind === "ok"
          ? // 사진이 오기 전에 고친 버전에도 사진을 채운다
            {
              ...x,
              style: styles?.[0] ?? x.style,
              draftStyles: styles,
              photo: res.image,
              cutout: "cutout" in res ? (res.cutout ?? null) : null,
              photos: res.images,
              pickPhoto: 0,
              picked: !(res.images && res.images.length > 1),
              cutouts: cutouts ?? { 0: ("cutout" in res ? res.cutout : null) ?? null },
              photoStatus: "idle",
              versions: x.versions?.map((v) => (v.item.layers.some((l) => l.kind === "image" && l.src) ? v : { ...v, item: withPhoto(v.item, res.image) })),
            }
          : res.kind === "off"
            ? { ...x, photoStatus: "off" }
            : { ...x, photoStatus: "error", photoMsg: res.message },
    );
  }

  // 트렌디 배치는 시안 4장을 나란히 보여 줄 때도 누끼로 보이게, 나머지 시안의 누끼를 미리 만든다 (크레딧 없음)
  const cutoutsFor = useRef<string | null>(null);
  useEffect(() => {
    const ph = result?.photos;
    if (!result || !ph || ph.length < 2 || result.draftStyles || result.mode !== "style" || !STYLE_PRESETS[result.style].layout) return;
    const key = ph[0].slice(-64);
    if (cutoutsFor.current === key) return;
    cutoutsFor.current = key;
    const id = req.current;
    ph.forEach((src, i) => {
      if (i === 0 || result.cutouts?.[i] !== undefined) return;
      void callCutout(src).then((cut) => {
        if (id !== req.current) return;
        setResult((x) => (x && x.photos?.[i] === src ? { ...x, cutouts: { ...(x.cutouts ?? {}), [i]: cut } } : x));
      });
    });
  }, [result]);

  /** 다시 만들기 (크레딧). 매장 배너형은 설계부터(2), 가이드 스타일은 그림만(1) */
  function regenerate() {
    if (!result) return;
    const id = ++req.current;
    // 다시 만든 것은 새 디자인으로 저장한다 (먼저 만든 것도 목록에 남음)
    designIdRef.current = null;
    setSavedId(null);
    const r = ai.status === "done" ? (ai.result ?? null) : null;
    const base: Result = { ...result, ticket: null, versions: undefined, view: -1, editMsg: undefined, regen: result.regen + 1, photo: undefined, photos: undefined, draftStyles: undefined, pickPhoto: 0, cutouts: undefined, review: undefined, reviewMsg: undefined, photoStatus: "idle", spec: result.mode === "shop" ? undefined : result.spec, status: result.mode === "shop" ? "loading" : "done" };
    void start(id, base, opt, r ?? undefined, shop);
  }

  // 첫 화면에서 만들기를 누르고 넘어왔으면 바로 AI 담당자에게 맡긴다
  // 만드는 중 (보내기 버튼 잠금 + 결과 칸으로 화면 이동)
  const generating = clarifyState?.status === "loading" || ai.status === "loading" || research?.status === "loading" || result?.status === "loading" || result?.photoStatus === "loading";
  const resultRef = useRef<HTMLElement>(null);

  /** 만들기: 먼저 비서가 빠진 것만 묻고(없으면 바로), 답을 붙여 만든다 */
  async function make(images = menuImages, force = false) {
    if (generating && !force) return;
    // 결과 칸이 그려지면 그쪽으로 내려가서 만드는 중인 게 바로 보이게
    window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    const t = text;
    setClarify({ status: "loading" });
    const q = await callClarify(t, chosenText(opt), photosRef.current.length > 0, images.length > 0);
    if (!q.ready && q.questions.length) return setClarify({ status: "ask", questions: q.questions, images, text: t });
    setClarify(null);
    build(t, images);
  }

  /** 질문에 답했으면: 카드뉴스를 골랐으면 카드뉴스 화면으로, 아니면 답을 붙여 만든다 */
  function answered(answers: Answer[]) {
    if (clarifyState?.status !== "ask") return;
    const { images, text: t } = clarifyState;
    const full = withAnswers(t, answers);
    const size = outputSize(answers);
    if (size === "cards") return router.push(`/create/cards?go=1&q=${encodeURIComponent(full.slice(0, 1600))}`);
    setClarify(null);
    build(full, images, size, lookFromText(answers.find((a) => a.id === "look")?.value ?? ""));
  }

  function build(t: string, images: string[], size: string | null = null, look: PhotoLook | null = null) {
    const p = parsePrompt(t);
    if (size) touched.current.add("sizes");
    if (look) touched.current.add("look");
    const sizes = size ? [size] : touched.current.has("sizes") ? opt.sizes : (one(p.opt.sizes) ?? opt.sizes);
    // 사진 느낌: 비서 질문 답 > 조건 설정에서 고른 것 > 글에 적힌 말 ("애니 느낌으로")
    const lk = look ?? (touched.current.has("look") ? opt.look : (lookFromText(t) ?? opt.look));
    const nextOpt = { ...opt, ...p.opt, sizes, look: lk };
    setParsed(p);
    setShop((s) => mergeShop(s, p));
    setOpt(nextOpt);
    setAi({ status: "loading" });
    void runAi(t, nextOpt, images, Boolean(p.opt.sizes) || touched.current.has("sizes"), p.shop);
  }

  // 첫 화면에서 만들기를 누르고 넘어왔으면 바로 시작 (먼저 빠진 것만 묻는다)
  useEffect(() => {
    if (handoff) clearPrompt();
    if (handoff?.go) window.setTimeout(() => void make([], true), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pickMenuPhotos(files: FileList | null) {
    if (!files?.length) return;
    const imgs = await Promise.all(Array.from(files).filter((f) => f.type.startsWith("image/")).slice(0, 3).map(shrinkForAi));
    setMenuImages(imgs);
    make(imgs);
  }

  const eff: AutoOptions = useMemo(() => ({ ...opt, mood: moodFrom(opt.style) ?? moodFrom(text) ?? opt.mood, wish: opt.style }), [opt, text]);
  const aiCopy = ai.status === "done" ? (ai.result?.copy ?? null) : null;
  // 결과 화면에서 고른 제목·부제 후보 (AI 문구가 새로 오면 처음 후보로)
  const [pickState, setPick] = useState<{ copy: AiCopy | null; title: number; sub: number }>({ copy: null, title: 0, sub: 0 });
  const pick = pickState.copy === aiCopy ? pickState : { title: 0, sub: 0 };
  const footerFacts = useMemo(
    () => ({ phone: shop.phone, address: ai.status === "done" ? (ai.result?.shop.address ?? "") : "", contactLabel: "예약 및 문의", cta: "지금 예약하기", qr: null }),
    [shop.phone, ai],
  );

  // 결과 한 장 그리기 (사진을 바꿔 바로 다시 그릴 때도 쓴다)
  const buildItem = useCallback(
    (res: Result | null): SetItem | null => {
      if (!res || res.status !== "done") return null;
      const size = BANNER_SIZES.find((b) => b.id === res.sizeId) ?? BANNER_SIZES[0];
      const photo = res.photo ?? photos[0] ?? null;
      if (res.mode === "shop") return res.spec ? { size, ...composeSpec(res.spec, footerFacts, photo, size) } : null;
      const pal = withAccent(PALETTES[eff.mood][0], eff.color);
      const content = buildContent({ ...shop, photo: null }, eff, pick.title, new Date(), aiCopy, ai.status === "done" ? (ai.result?.shop.address ?? "") : "", pick.sub);
      return { size, ...composeStyled(STYLE_PRESETS[res.style], content, pal, size, res.photo ?? null, eff.audience, { textScale: eff.textScale, decor: eff.decor }, eff.color, res.cutout ?? null) };
    },
    [photos, footerFacts, eff, shop, aiCopy, ai, pick.title, pick.sub],
  );
  const item: SetItem | null = useMemo(() => buildItem(result), [buildItem, result]);

  /** 제목·부제 후보 (AI 가 만든 3개씩). 사진 배너(가이드·트렌디 스타일) 원본에서만 고른다 */
  const clean = (t: string) => t.replace(/\\n/g, "\n").trim();
  const copyChoice: CopyChoice | null =
    result && result.mode === "style" && !result.loaded && aiCopy && aiCopy.titles.filter((t) => t.trim()).length > 1
      ? {
          titles: aiCopy.titles.map(clean).filter(Boolean),
          // 가게 소개가 있으면 부제 자리에 소개가 들어가고, 가격 안내는 부제를 쓰지 않는다
          subs: shop.intro.trim() || eff.purpose === "price" ? [] : aiCopy.subs.map(clean).filter(Boolean),
          title: pick.title,
          sub: pick.sub,
          onPick: (kind, i) => setPick({ copy: aiCopy, title: kind === "title" ? i : pick.title, sub: kind === "sub" ? i : pick.sub }),
        }
      : null;

  // 말로 고친 버전을 보고 있으면 그 버전을 보여 준다
  const shown: SetItem | null = result && result.view !== undefined && result.view >= 0 ? (result.versions?.[result.view]?.item ?? item) : item;
  // 처음에는 시안 4장을 완성된 배너로 나란히 보여 주고 고르게 한다 (2026-10-26 사용자 지시)
  const drafts: SetItem[] | null = useMemo(
    () =>
      result && result.photos && result.photos.length > 1 && !result.picked
        ? result.photos.map((p, i) => buildItem({ ...result, style: result.draftStyles?.[i] ?? result.style, photo: p, cutout: result.cutouts?.[i] ?? null, view: -1 })).filter((d): d is SetItem => Boolean(d))
        : null,
    [result, buildItem],
  );

  /** 결과 화면에서 바로 고친 것: "직접 수정" 버전에 담는다 (보고 있는 게 직접 수정 버전이면 그 자리에서 바꿈) */
  function manualEdit(layers: Layer[]) {
    setResult((x) => {
      if (!x) return x;
      const versions = [...(x.versions ?? [])];
      const v = x.view ?? -1;
      const base = v >= 0 ? versions[v]?.item : item;
      if (!base) return x;
      if (v >= 0 && versions[v].manual) {
        versions[v] = { ...versions[v], item: { ...base, layers } };
        return { ...x, versions };
      }
      versions.push({ item: { ...base, layers }, summary: "직접 수정", manual: true });
      return { ...x, versions, view: versions.length - 1 };
    });
  }

  /** 말로 고치기: 보고 있는 버전을 고쳐 새 버전을 만든다 (사진을 바꾸라면 새 사진까지) */
  /**
   * 말로 고치기. 사장님이 사진을 같이 넣으면: 그 사진을 원본 디자인의 메인 사진으로 넣어 다시 그린 뒤(트렌디면 누끼도),
   * AI 가 그 사진과 어울리게 글자색·바탕·위치를 다듬는다. 새 AI 사진은 만들지 않는다.
   */
  async function editWith(instruction: string, ownPhoto: string | null = null) {
    if (!result || !shown || result.editing) return;
    const id = req.current;
    let base = shown;
    let small: string | null = null;
    setResult((x) => (x ? { ...x, editing: true, editMsg: undefined } : x));
    if (ownPhoto) {
      const [data, preview] = await Promise.all([photoData(ownPhoto).catch(() => null), photoData(ownPhoto, 1024, 0.8).catch(() => null)]);
      if (id !== req.current) return;
      if (!data) return setResult((x) => (x ? { ...x, editing: false, editMsg: "넣은 사진을 읽지 못했어요." } : x));
      small = preview;
      if (result.loaded) {
        // 내 디자인에서 연 것: 다시 그릴 재료가 없으니 지금 모습의 메인 사진 칸만 바꾼다
        base = withPhoto(shown, data);
        const swapped = base;
        setResult((x) => (x ? { ...x, versions: [...(x.versions ?? []), { item: swapped, summary: "사진을 바꿨어요", manual: true }], view: (x.versions ?? []).length } : x));
      } else {
        const trend = result.mode === "style" && Boolean(STYLE_PRESETS[result.style].layout);
        const cut = trend ? await callCutout(data) : null;
        if (id !== req.current) return;
        const next: Result = { ...result, photo: data, cutout: cut, photos: undefined, cutouts: undefined, view: -1, editing: true, editMsg: undefined, photoStatus: "idle" };
        const drawn = buildItem(next);
        setResult(next);
        if (!drawn) return setResult((x) => (x ? { ...x, editing: false } : x));
        base = drawn;
      }
    }
    const res = await callEdit(instruction, base, small);
    if (id !== req.current) return;
    if (res.kind !== "ok") return setResult((x) => (x ? { ...x, editing: false, editMsg: res.kind === "off" ? "수정 기능이 아직 연결되지 않았어요." : res.message } : x));
    const next = applyEdit(base, res.result);
    let at = -1;
    setResult((x) => {
      if (!x) return x;
      const versions = [...(x.versions ?? []), { item: next, summary: res.result.summary }];
      at = versions.length - 1;
      return { ...x, versions, view: at, editing: false };
    });
    if (!res.result.hero) return;
    setResult((x) => (x ? { ...x, photoStatus: "loading" } : x));
    const ph = await callHero(res.result.hero, undefined, opt.look);
    if (id !== req.current) return;
    setResult((x) => {
      if (!x) return x;
      if (ph.kind !== "ok") return { ...x, photoStatus: ph.kind === "off" ? "off" : "error", photoMsg: ph.kind === "error" ? ph.message : undefined };
      const versions = (x.versions ?? []).map((v, i) => (i === at ? { ...v, item: withPhoto(v.item, ph.image) } : v));
      return { ...x, versions, photoStatus: "idle" };
    });
  }

  /**
   * 시안 고르기: 한 번에 만든 AI 사진 4장 중 하나로 바꾼다 (크레딧 없음).
   * 트렌디 배치는 그 사진의 누끼를 만들어 쓰고(한 번 만든 것은 다시 씀), AI 검수 버전은 같은 수정을 새 사진 위에 다시 적용한다.
   */
  async function pickVariant(i: number) {
    if (!result?.photos?.[i] || result.photoStatus === "loading") return;
    if (result.pickPhoto === i) return setResult((x) => (x ? { ...x, picked: true } : x));
    const id = req.current;
    const src = result.photos[i];
    const style = result.draftStyles?.[i] ?? result.style;
    const trend = result.mode === "style" && Boolean(STYLE_PRESETS[style].layout);
    let cut = result.cutouts?.[i];
    if (trend && cut === undefined) {
      setResult((x) => (x ? { ...x, photoStatus: "loading" } : x));
      cut = await callCutout(src);
      if (id !== req.current) return;
    }
    setResult((x) => {
      if (!x) return x;
      const next: Result = { ...x, style, photo: src, cutout: trend ? (cut ?? null) : null, pickPhoto: i, picked: true, cutouts: { ...(x.cutouts ?? {}), [i]: cut ?? null }, photoStatus: "idle" };
      const base = buildItem({ ...next, view: -1 });
      const versions = base ? (x.versions ?? []).map((v) => (v.patch ? { ...v, item: applyEdit(base, v.patch) } : v)) : x.versions;
      return { ...next, versions };
    });
  }

  /**
   * AI 검수: 지금 보이는 디자인을 그림으로 찍어 상용 배너 레퍼런스와 비교해 고친 새 버전을 만든다.
   * 새 디자인은 다 그려지면 한 번 자동(쿠폰으로 무료), 그 뒤 "AI 검수" 버튼은 100크레딧.
   */
  async function runReview() {
    if (!result || !shown || !exportRef.current || result.review === "loading" || result.editing) return;
    const id = req.current;
    const base = shown;
    const ticket = result.ticket;
    setResult((x) => (x ? { ...x, review: "loading", reviewMsg: undefined, ticket: null } : x));
    // 사진·글꼴이 캔버스에 다 그려지도록 잠깐 기다린 뒤 찍는다 (긴 변 1400px)
    await new Promise((ok) => setTimeout(ok, 600));
    const long = 1400;
    const w = base.size.width >= base.size.height ? long : Math.round((long * base.size.width) / base.size.height);
    const blob = await exportRef.current?.({ width: w, mime: "image/jpeg" }).catch(() => null);
    const draft = blob
      ? await new Promise<string | null>((ok) => {
          const fr = new FileReader();
          fr.onload = () => ok(typeof fr.result === "string" ? fr.result : null);
          fr.onerror = () => ok(null);
          fr.readAsDataURL(blob);
        })
      : null;
    if (id !== req.current) return;
    if (!draft) return setResult((x) => (x ? { ...x, review: "error", reviewMsg: "디자인을 그림으로 찍지 못했어요." } : x));
    const facts = [shop.name, shop.phone, shop.benefit, shop.period, ...shop.menus.filter((mn) => mn.name.trim()).map((mn) => `${mn.name} ${mn.price}`)].filter((v) => v.trim()).join("\n");
    const r = await callReview(base, draft, facts, ai.status === "done" ? (ai.result?.design.industry ?? "") : "", ticket);
    if (id !== req.current) return;
    if (r.kind !== "ok") return setResult((x) => (x ? { ...x, review: "error", reviewMsg: r.kind === "off" ? "검수 기능이 아직 연결되지 않았어요." : r.message } : x));
    if (!r.result.patches.length && !r.result.background) return setResult((x) => (x ? { ...x, review: "done", reviewMsg: r.result.summary } : x));
    const next = applyEdit(base, r.result);
    setResult((x) => {
      if (!x) return x;
      const versions = [...(x.versions ?? []), { item: next, summary: r.result.summary, review: true, issues: r.result.issues, patch: r.result }];
      return { ...x, versions, view: versions.length - 1, review: "done" };
    });
  }

  // 새 디자인이 다 그려지면(사진까지) AI 검수를 한 번 자동으로
  const autoReviewed = useRef<string | null>(null);
  useEffect(() => {
    if (!result || result.loaded || result.status !== "done" || result.photoStatus === "loading" || !result.ticket || result.review || result.editing || (result.versions?.length ?? 0) > 0) return;
    // 시안 4장 중 하나를 고른 뒤에 검수한다
    if ((result.photos?.length ?? 0) > 1 && !result.picked) return;
    if (autoReviewed.current === result.ticket) return;
    autoReviewed.current = result.ticket;
    const t = window.setTimeout(() => void runReview(), 800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  // 내 디자인 자동 저장: 디자인이 다 그려지고(사진 포함) 1.5초 동안 더 바뀌지 않으면 저장한다
  useEffect(() => {
    if (!result || result.status !== "done" || !shown || result.photoStatus === "loading" || result.editing) return;
    if ((result.photos?.length ?? 0) > 1 && !result.picked) return;
    const id = req.current;
    const t = window.setTimeout(async () => {
      const layers = shown.layers.map((l) => (l.kind === "image" && l.src && uploaded.current.has(l.src) ? { ...l, src: uploaded.current.get(l.src)! } : l));
      const sig = JSON.stringify([shown.size.id, shown.background, layers]);
      if (sig === lastSaved.current) return;
      const title = `${shop.name.trim() || "디자인"} · ${result.spec?.name || (result.mode === "shop" ? "매장 배너형" : STYLE_PRESETS[result.style].name)}`.slice(0, 60);
      const r = await saveDesign(designIdRef.current, { title, sizeId: shown.size.id, style: result.style, mode: result.mode, background: shown.background, layers, thumb: snapshotRef.current?.() ?? undefined });
      if (!r || id !== req.current) return;
      designIdRef.current = r.id;
      r.layers.forEach((l, i) => {
        const before = layers[i];
        if (before?.kind === "image" && before.src?.startsWith("data:") && l.kind === "image" && l.src) uploaded.current.set(before.src, l.src);
      });
      lastSaved.current = JSON.stringify([shown.size.id, shown.background, r.layers]);
      setSavedId(r.id);
    }, 1500);
    return () => window.clearTimeout(t);
    // 보이는 디자인이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, result?.status, result?.photoStatus, result?.editing]);

  // 내 디자인에서 열기 (/create?d=…)
  useEffect(() => {
    if (!initialDesignId) return;
    let alive = true;
    void loadDesign(initialDesignId).then((d) => {
      if (!alive || !d) return;
      const size = BANNER_SIZES.find((b) => b.id === d.sizeId) ?? BANNER_SIZES[0];
      const it: SetItem = { size, background: d.background, layers: d.layers };
      lastSaved.current = JSON.stringify([size.id, d.background, d.layers]);
      setSavedId(d.id);
      const style = (d.style in STYLE_PRESETS ? d.style : "directors_cut") as StyleId;
      setResult({ mode: d.mode === "shop" ? "shop" : "style", style, sizeId: size.id, status: "done", photoStatus: "idle", regen: 0, versions: [{ item: it, summary: "", manual: true }], view: 0, loaded: true });
    });
    return () => {
      alive = false;
    };
  }, [initialDesignId]);

  // 캔버스 글꼴을 미리 받아 둔 뒤 다시 그린다
  const fontKey = shown ? shown.layers.map((l) => (l.kind === "text" ? `${l.font}${l.fontWeight}${l.text}` : "")).join("") : "";
  useEffect(() => {
    if (!shown) return;
    let alive = true;
    const jobs: Promise<unknown>[] = [loadCanvasSans(fontFamily)];
    for (const l of shown.layers) if (l.kind === "text" && l.font && l.font !== "sans") jobs.push(loadFontFor(l.font, l.fontWeight, l.text, Boolean(l.italic)));
    Promise.all(jobs).then(() => alive && setFontsTick((t) => t + 1));
    return () => {
      alive = false;
    };
    // 글이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontKey, fontFamily]);

  const setS = <K extends keyof ShopInput>(k: K, v: ShopInput[K]) => setShop((s) => ({ ...s, [k]: v }));
  const setMenu = (i: number, patch: Partial<MenuItem>) => setS("menus", shop.menus.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  /**
   * 결과 화면에서 바로 다운로드 (편집기와 같은 요금제 규칙):
   * 스탠다드·프로·관리자 = 인쇄 크기 JPG, 라이트 = 화면용 PNG(긴 변 2000px), 무료 체험 = 워터마크 + 긴 변 1600px
   */
  async function downloadResult() {
    const it = shown;
    if (!it || !exportRef.current) return;
    const plan = initialCredits && !initialCredits.unlimited ? initialCredits.plan : null;
    const screen = plan ? screenOnly(plan) : false;
    const mark = plan ? watermarkOn(plan) : false;
    const out = screen || mark ? screenPixels(it.size) : exportPixels(it.size);
    const mime = screen ? "image/png" : "image/jpeg";
    setDownloading(true);
    try {
      let blob = await exportRef.current({ width: out.w, mime });
      if (!blob) return;
      if (mark) blob = await addWatermark(blob, mime);
      // 휴대폰은 공유 창(사진 저장·인스타·카톡), PC 는 파일 다운로드
      await saveImages([{ blob, name: `banner-${it.size.id}-${out.w}x${out.h}${mark ? "-preview" : ""}.${mime === "image/png" ? "png" : "jpg"}` }]);
    } finally {
      setDownloading(false);
    }
  }

  function openInEditor(it: SetItem) {
    setDraft({ size: it.size, background: it.background, layers: it.layers, designId: designIdRef.current, title: `${shop.name.trim() || "디자인"} · ${SIZE_SHORT[it.size.id] ?? it.size.label}` });
    router.push("/banner");
  }

  return (
    <div className="lg:grid lg:h-full lg:grid-cols-[minmax(380px,460px)_1fr]">
      {/* 왼쪽: 만들기 칸 (수노 작업 화면처럼 따로 스크롤) */}
      <div className="space-y-4 px-5 pb-10 pt-8 lg:overflow-y-auto lg:border-r lg:border-line-soft">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold">배너 만들기</h1>
          {credits.balance !== null && (
          <div className="flex items-center gap-3 text-sm">
            <span className="tabular-nums text-body">
              크레딧 <b className="font-bold text-ink">{fmtCredits(credits.balance)}</b>
            </span>
            <a href="/pricing" className="font-medium text-brand-700 underline-offset-4 hover:underline">
              요금제
            </a>
          </div>
          )}
        </div>
        {credits.out && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-brand-50 px-4 py-3 text-sm text-body" role="alert">
            <span>크레딧이 부족해요.</span>
            <a href="/pricing" className="press inline-flex h-10 items-center rounded-full bg-brand-700 px-4 font-medium text-white hover:bg-brand-800">
              요금제 보기
            </a>
          </div>
        )}
        <PromptBox
          text={text}
          onText={setText}
          photos={photos}
          onPhotos={setPhotos}
          optionsOpen={optionsOpen}
          onToggleOptions={() => setOptionsOpen((v) => !v)}
          onSubmit={() => make()}
          busy={generating}
          size={opt.sizes[0]}
          onSize={(id) => {
            // 카드뉴스는 따로 만드는 화면으로 (적던 글은 가져간다)
            if (id === "cards") return router.push(`/create/cards?q=${encodeURIComponent(text.trim().slice(0, 1600))}`);
            touched.current.add("sizes");
            setOpt((o) => ({ ...o, sizes: [id], preset: o.preset === "shop" && id !== "xbanner" ? "auto" : o.preset }));
          }}
          sizeLocked={(id) => Boolean(initialCredits && !initialCredits.unlimited && !(id === "cards" ? cardsAllowed(initialCredits.plan) : sizeAllowed(initialCredits.plan, id)))}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1">
          <button type="button" onClick={() => menuRef.current?.click()} className="press inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand-700 underline-offset-4 hover:underline">
            메뉴판·가격표 사진으로 메뉴 채우기{menuImages.length ? ` (${menuImages.length}장)` : ""}
          </button>
          <input ref={menuRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void pickMenuPhotos(e.target.files)} />
        </div>
        {optionsOpen && (
          <OptionsPanel
            opt={opt}
            plan={initialCredits && !initialCredits.unlimited ? initialCredits.plan : null}
            onChange={(patch) => {
              for (const k of Object.keys(patch) as (keyof AutoOptions)[]) touched.current.add(k);
              setOpt((o) => ({ ...o, ...patch }));
            }}
          />
        )}

        {!parsed && (
          <div className="pt-4">
            <p className="text-sm text-muted">이렇게 적어 보세요</p>
            <ul className="mt-3 space-y-2">
              {examples.slice(0, 3).map((e) => (
                <li key={e}>
                  <button type="button" onClick={() => setText(e)} className="press w-full rounded-card border border-line-soft bg-subtle px-4 py-3 text-left text-base text-body hover:border-line">
                    {e}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {parsed && (
          <div className="space-y-3">
            <ResearchStatus state={research} />
            <AiStatus ai={ai} onRetry={() => make()} />
            {ai.status !== "done" && parsed.found.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted">알아낸 정보</span>
                {parsed.found.map((f) => (
                  <span key={f} className="rounded-full bg-subtle px-3 py-1 text-sm text-body">
                    {f}
                  </span>
                ))}
              </div>
            )}
            <details className="group rounded-card border border-line-soft bg-white" open={!shop.name}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-base font-medium">
                가게 정보 확인·고치기
                <span className="text-faint transition-transform duration-200 ease-out group-open:rotate-45">+</span>
              </summary>
              <div className="grid gap-3 px-4 pb-4 md:grid-cols-2">
                <input className={INPUT} value={shop.name} onChange={(e) => setS("name", e.target.value)} placeholder="가게 이름" aria-label="가게 이름" />
                <input className={INPUT} value={shop.phone} onChange={(e) => setS("phone", e.target.value)} placeholder="전화번호" aria-label="전화번호" inputMode="tel" />
                <input className={INPUT} value={shop.benefit} onChange={(e) => setS("benefit", e.target.value)} placeholder="혜택 (예: 첫 방문 20% 할인)" aria-label="혜택" />
                <input className={INPUT} value={shop.period} onChange={(e) => setS("period", e.target.value)} placeholder="기간 (예: 10.1 — 10.31)" aria-label="기간" />
                <input className={`${INPUT} md:col-span-2`} value={shop.intro} onChange={(e) => setS("intro", e.target.value)} placeholder="한 줄 소개 (선택)" aria-label="한 줄 소개" />
                <div className="space-y-2 md:col-span-2">
                  <p className="text-sm text-muted">메뉴·가격 (가격표·회원권에 쓰여요)</p>
                  {shop.menus.map((m, i) => (
                    <div key={i} className="flex gap-2">
                      <input className={INPUT} value={m.name} onChange={(e) => setMenu(i, { name: e.target.value })} placeholder="메뉴 이름" aria-label={`메뉴 ${i + 1} 이름`} />
                      <input className={`${INPUT} w-36 shrink-0`} value={m.price} onChange={(e) => setMenu(i, { price: e.target.value })} placeholder="70000" inputMode="numeric" aria-label={`메뉴 ${i + 1} 가격`} />
                      {shop.menus.length > 1 && (
                        <button type="button" onClick={() => setS("menus", shop.menus.filter((_, j) => j !== i))} className="press h-12 w-12 shrink-0 rounded-btn border border-line text-muted hover:bg-subtle" aria-label="이 줄 지우기">
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                  {shop.menus.length < 8 && (
                    <button type="button" onClick={() => setS("menus", [...shop.menus, { name: "", price: "" }])} className="press h-11 rounded-btn px-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
                      + 한 줄 더
                    </button>
                  )}
                </div>
              </div>
            </details>
          </div>
        )}
      </div>

      {/* 오른쪽: 결과 + 최근 작업 */}
      <div className="space-y-12 border-t border-line-soft px-5 pb-24 pt-8 lg:overflow-y-auto lg:border-t-0 lg:px-8">
      {result || ai.status === "loading" || clarifyState ? (
        <section ref={resultRef} className="mx-auto max-w-[800px] scroll-mt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold">
              {SIZE_SHORT[result?.sizeId ?? opt.sizes[0]] ?? ""}
              {result && !result.loaded && !drafts && <span className="ml-2 text-sm font-medium text-muted">{result.mode === "shop" ? "매장 배너형" : STYLE_PRESETS[result.style].name}</span>}
            </h2>
            <div className="flex items-center gap-3">
              {savedId && (
                <a href="/designs" className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
                  내 디자인에 저장됨
                </a>
              )}
              {result?.status === "done" && shown && !drafts && (
                <button
                  type="button"
                  onClick={() => void downloadResult()}
                  disabled={downloading}
                  className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-medium text-white disabled:opacity-50"
                >
                  {downloading && <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
                  다운로드
                </button>
              )}
              {saveRetry}
            </div>
          </div>
          <div className="mt-6">
            {clarifyState?.status === "ask" ? (
              <Questions
                key={clarifyState.text}
                questions={clarifyState.questions}
                onDone={answered}
                onSkip={() => {
                  const { images, text: t } = clarifyState;
                  setClarify(null);
                  build(t, images);
                }}
              />
            ) : clarifyState?.status === "loading" ? (
              <Waiting text="PROMO가 내용을 확인하는 중…" />
            ) : result ? (
              drafts ? (
                <Drafts key={`d-${result.regen}-${fontsTick}`} items={drafts} fontFamily={fontFamily} onPick={(i) => void pickVariant(i)} busy={result.photoStatus === "loading"} watermark={Boolean(initialCredits && !initialCredits.unlimited && watermarkOn(initialCredits.plan))} />
              ) : (
              <ResultCard
                key={`${result.sizeId}-${result.style}-${result.regen}-${fontsTick}`}
                state={result}
                item={shown}
                fontFamily={fontFamily}
                onRegen={regenerate}
                onPick={openInEditor}
                onEdit={(t, p) => void editWith(t, p)}
                onManual={manualEdit}
                snapshotRef={snapshotRef}
                exportRef={exportRef}
                onView={(v) => setResult((x) => (x ? { ...x, view: v } : x))}
                onReview={() => void runReview()}
                onDrafts={() => setResult((x) => (x ? { ...x, picked: false } : x))}
                copy={copyChoice}
                watermark={Boolean(initialCredits && !initialCredits.unlimited && watermarkOn(initialCredits.plan))}
              />
              )
            ) : (
              <Waiting text="PROMO가 제작 중…" />
            )}
          </div>
        </section>
      ) : (
        <div className="hidden min-h-[360px] items-center justify-center rounded-card border border-dashed border-line lg:flex" aria-hidden>
          <Icon name="sparkle" className="h-8 w-8 text-faint" />
        </div>
      )}
        <div className="mx-auto max-w-[800px]">
          <RecentWorks refresh={savedId} current={savedId ?? initialDesignId} kind="banner" />
        </div>
      </div>
    </div>
  );
}

/** AI 담당자 상태 줄 */
function AiStatus({ ai, onRetry }: { ai: AiState; onRetry: () => void }) {
  if (ai.status === "idle") return null;
  if (ai.status === "loading")
    return (
      <p className="flex items-center gap-2 rounded-card bg-brand-50 px-4 py-3 text-sm text-body" role="status">
        <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
        PROMO가 제작 중…
      </p>
    );
  if (ai.status === "off") return <p className="rounded-card bg-subtle px-4 py-3 text-sm text-muted">AI가 아직 연결되지 않아 간단 읽기로 만들었어요.</p>;
  if (ai.status === "error")
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-subtle px-4 py-3 text-sm text-body">
        <span>{ai.message} 지금은 간단 읽기로 만든 시안이에요.</span>
        <button type="button" onClick={onRetry} className="press inline-flex h-11 items-center rounded-full border border-line bg-white px-4 font-medium hover:bg-subtle">
          다시 시도
        </button>
      </div>
    );
  const r = ai.result!;
  const src = sourceMessage(ai.source ?? null);
  const found = [r.shop.name && `가게 ${r.shop.name}`, r.shop.category && r.shop.category, r.shop.phone && `전화 ${r.shop.phone}`, r.shop.benefit && `혜택 ${r.shop.benefit}`, r.shop.period && `기간 ${r.shop.period}`, r.shop.menus.length ? `메뉴 ${r.shop.menus.length}개` : ""].filter(Boolean) as string[];
  return (
    <div className="space-y-2 rounded-card bg-brand-50 px-4 py-3 text-sm text-body">
      <p>
        <b className="font-medium text-brand-700">PROMO</b> {r.design.reason}
      </p>
      {src && <p className="text-muted">{src}</p>}
      {found.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {found.map((f) => (
            <span key={f} className="rounded-full bg-white px-3 py-1">
              {f}
            </span>
          ))}
        </div>
      )}
      {r.notes && <p className="text-muted">확인해 주세요: {r.notes}</p>}
    </div>
  );
}


/** 시장 조사 상태·결과 (찾은 시세·짜임새·출처) */
function ResearchStatus({ state }: { state: ResearchState }) {
  if (!state) return null;
  if (state.status === "loading")
    return (
      <p className="flex items-center gap-2 rounded-card bg-brand-50 px-4 py-3 text-sm text-body" role="status">
        <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
        PROMO가 시장 조사 중… (30초~1분)
      </p>
    );
  if (state.status === "locked")
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-subtle px-4 py-3 text-sm text-body">
        <span>시장 조사는 스탠다드·프로 전용이에요.</span>
        <a href="/pricing" className="font-medium text-brand-700 underline-offset-4 hover:underline">
          요금제
        </a>
      </div>
    );
  if (state.status === "error") return <p className="rounded-card bg-subtle px-4 py-3 text-sm text-body">{state.message}</p>;
  const r = state.research!;
  const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
  return (
    <div className="space-y-2 rounded-card border border-line-soft bg-white px-4 py-3 text-sm text-body">
      <p>
        <b className="font-medium text-brand-700">시장 조사</b> {r.summary}
      </p>
      {r.prices.length > 0 && (
        <ul className="space-y-1">
          {r.prices.map((p) => (
            <li key={p.item} className="flex flex-wrap gap-x-2 tabular-nums">
              <span className="font-medium text-ink">{p.item}</span>
              <span>보통 {won(p.typical || p.low || p.high)}</span>
              <span className="text-muted">
                {won(p.low || p.typical)}~{won(p.high || p.typical)} · {p.count}곳
              </span>
            </li>
          ))}
        </ul>
      )}
      {r.programs.length > 0 && (
        <ul className="space-y-1">
          {r.programs.map((p) => (
            <li key={p.name + p.outline}>
              <span className="font-medium text-ink">{p.name}</span> <span className="text-muted">{p.outline}</span>
            </li>
          ))}
        </ul>
      )}
      {r.notes && <p className="text-muted">{r.notes}</p>}
      {r.sources.length > 0 && (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
          {r.sources.map((s, i) => (
            <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="underline-offset-4 hover:underline">
              출처 {i + 1}
            </a>
          ))}
        </p>
      )}
    </div>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-card bg-subtle text-sm text-muted" role="status">
      <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
      {text}
    </div>
  );
}

/** 결과 한 장 + 다시 만들기(횟수 제한)·편집하기 */
function ResultCard({
  state,
  item,
  fontFamily,
  onRegen,
  onPick,
  onEdit,
  onView,
  onReview,
  onDrafts,
  onManual,
  snapshotRef,
  exportRef,
  watermark,
  copy,
}: {
  state: Result;
  item: SetItem | null;
  fontFamily: string;
  onRegen: () => void;
  onPick: (it: SetItem) => void;
  onEdit: (instruction: string, photo: string | null) => void;
  onView: (v: number) => void;
  onReview: () => void;
  onDrafts: () => void;
  onManual: (layers: Layer[]) => void;
  snapshotRef: React.MutableRefObject<(() => string | null) | null>;
  exportRef: React.MutableRefObject<((opts?: { width?: number; mime?: "image/png" | "image/jpeg" }) => Promise<Blob | null>) | null>;
  copy: CopyChoice | null;
  /** 무료 체험: 미리보기에 워터마크 */
  watermark: boolean;
}) {
  const [ask, setAsk] = useState("");
  // AI 로 고칠 때 같이 넣는 사장님 사진 (넣으면 그 사진으로 바꾸고 어울리게 다듬는다)
  const [askPhoto, setAskPhoto] = useState<string | null>(null);
  const askFile = useRef<HTMLInputElement>(null);
  if (state.status === "loading") return <Waiting text="PROMO가 제작 중…" />;
  if (state.status !== "done" || !item)
    return <div className="rounded-card bg-subtle p-6 text-sm text-muted">{state.status === "off" ? "디자인 기능이 아직 연결되지 않았어요." : state.message}</div>;
  const versions = state.versions ?? [];
  const view = state.view ?? -1;
  const busy = state.photoStatus === "loading";
  const wide = item.size.width / item.size.height > 1.6;
  return (
    <div className="space-y-4">
      <div className="relative grid">
        <LiveCanvas item={item} fontFamily={fontFamily} maxH={wide ? 420 : 720} onChange={onManual} snapshotRef={snapshotRef} exportRef={exportRef} watermark={watermark} />
        {busy && (
          <div className="pointer-events-none absolute inset-2 flex flex-col items-center justify-center gap-3 rounded-card bg-white/70 text-sm font-medium text-body backdrop-blur-sm" role="status">
            <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
            PROMO가 사진 시안 제작 중… (20~40초)
          </div>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if ((!ask.trim() && !askPhoto) || state.editing) return;
          onEdit(ask.trim(), askPhoto);
          setAsk("");
          setAskPhoto(null);
        }}
        className="flex items-center gap-2 rounded-full border border-line bg-white p-1.5 pl-2 shadow-sm focus-within:border-ink"
      >
        <input
          ref={askFile}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f && f.type.startsWith("image/")) setAskPhoto(URL.createObjectURL(f));
            e.target.value = "";
          }}
        />
        {askPhoto ? (
          <span className="relative h-10 w-10 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={askPhoto} alt="넣을 사진" className="h-10 w-10 rounded-full object-cover ring-1 ring-line" />
            <button
              type="button"
              onClick={() => setAskPhoto(null)}
              aria-label="넣을 사진 빼기"
              className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-xs text-white"
            >
              ×
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => askFile.current?.click()}
            disabled={state.editing}
            aria-label="사진 넣기"
            title="사진 넣기"
            className="press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-ink hover:bg-subtle disabled:opacity-40"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="M21 16l-5-5-8 8" />
            </svg>
          </button>
        )}
        <input
          value={ask}
          onChange={(e) => setAsk(e.target.value)}
          maxLength={300}
          disabled={state.editing}
          placeholder="예: 제목 더 크게, 색은 따뜻하게, 사진은 더 밝게"
          aria-label="고칠 내용"
          className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={(!ask.trim() && !askPhoto) || state.editing}
          className="press inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white disabled:opacity-40"
        >
          {state.editing && <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
          수정 요청<span className="ml-1.5 text-white/60">{fmtCredits(CREDIT_COST.edit)}크레딧</span>
        </button>
      </form>
      {state.spec?.name && <p className="text-base font-bold">{state.spec.name}</p>}
      {copy && view < 0 && (
        <div className="space-y-3 rounded-card border border-line p-4">
          <ChoiceRow label="제목" items={copy.titles} value={copy.title} onPick={(i) => copy.onPick("title", i)} />
          {copy.subs.length > 1 && <ChoiceRow label="부제" items={copy.subs} value={copy.sub} onPick={(i) => copy.onPick("sub", i)} />}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => onPick(item)} className="press inline-flex h-11 items-center rounded-full bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
          편집하기
        </button>
        {!state.loaded && (
          <button
          type="button"
          onClick={onRegen}
          disabled={busy}
          className="press inline-flex h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
        >
          {state.mode === "shop" ? "다른 디자인으로 다시 만들기" : "사진 다시 만들기"} <span className="ml-1.5 text-muted">{fmtCredits(state.mode === "shop" ? CREDIT_COST.design + CREDIT_COST.imageSet : CREDIT_COST.imageSet)}크레딧</span>
          </button>
        )}
      </div>
      {state.photoStatus === "off" && <p className="text-sm text-muted">사진 기능이 아직 연결되지 않았어요.</p>}
      {state.photoStatus === "error" && <p className="text-sm text-danger">{state.photoMsg}</p>}

      {(state.photos?.length ?? 0) > 1 && (
        <button type="button" onClick={onDrafts} disabled={busy || state.editing} className="press inline-flex h-9 items-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-subtle disabled:opacity-50">
          시안 다시 고르기
        </button>
      )}
      {state.editMsg && <p className="text-sm text-danger">{state.editMsg}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {state.review === "loading" ? (
          <p className="flex items-center gap-2 text-sm text-body" role="status">
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
            PROMO가 검수 중…
          </p>
        ) : (
          <button type="button" onClick={onReview} disabled={busy || state.editing} className="press inline-flex h-9 items-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-subtle disabled:opacity-50">
            디자인 검수<span className="ml-1.5 text-muted">{fmtCredits(CREDIT_COST.review)}크레딧</span>
          </button>
        )}
        {state.review !== "loading" && state.reviewMsg && <span className={`text-sm ${state.review === "error" ? "text-danger" : "text-muted"}`}>{state.reviewMsg}</span>}
      </div>
      {versions.length > (state.loaded ? 1 : 0) && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {[...(state.loaded ? [] : [-1]), ...versions.map((_, i) => i)].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onView(v)}
                aria-pressed={view === v}
                className={`press inline-flex h-9 items-center rounded-full border px-3 text-sm ${view === v ? "border-ink bg-ink font-medium text-white" : "border-line bg-white text-body hover:bg-subtle"}`}
              >
                {v < 0 ? "원본" : versions[v].manual ? `직접 수정 ${v + 1}` : versions[v].review ? "디자인 검수" : `수정 ${v + 1}`}
              </button>
            ))}
          </div>
          {view >= 0 && !versions[view]?.manual && <p className="text-sm text-body">{versions[view]?.summary}</p>}
          {view >= 0 && (versions[view]?.issues?.length ?? 0) > 0 && (
            <ul className="space-y-1 text-sm text-muted">
              {versions[view].issues!.map((t) => (
                <li key={t}>· {t}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** 시안 4장: 완성된 배너를 나란히 보여 주고 하나를 고르게 한다 (고르면 크게 보며 고치기) */
function Drafts({ items, fontFamily, onPick, busy, watermark }: { items: SetItem[]; fontFamily: string; onPick: (i: number) => void; busy: boolean; watermark: boolean }) {
  const tall = items[0] && items[0].size.height / items[0].size.width >= 2;
  const wide = items[0] && items[0].size.width / items[0].size.height > 1.6;
  return (
    <div className={`grid gap-4 ${wide ? "grid-cols-1" : tall ? "grid-cols-2 xl:grid-cols-4" : "grid-cols-2"}`} role="radiogroup" aria-label="시안">
      {items.map((it, i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={false}
          aria-label={`시안 ${i + 1}`}
          onClick={() => onPick(i)}
          disabled={busy}
          className="press group relative overflow-hidden rounded-card border border-line-soft bg-subtle p-2 text-left transition-colors hover:border-brand-500 disabled:opacity-60"
        >
          <span className="pointer-events-none block">
            <LiveCanvas item={it} fontFamily={fontFamily} maxH={wide ? 260 : tall ? 520 : 380} onChange={() => {}} watermark={watermark} />
          </span>
          <span className="absolute left-3 top-3 rounded-full bg-ink/85 px-2.5 py-0.5 text-xs font-bold text-white">시안 {i + 1}</span>
          <span className="absolute inset-x-2 bottom-2 hidden items-center justify-center rounded-btn bg-brand-700 py-2 text-sm font-medium text-white group-hover:flex">이 시안으로</span>
        </button>
      ))}
    </div>
  );
}

/** 결과 화면 제목·부제 후보 고르기 */
type CopyChoice = { titles: string[]; subs: string[]; title: number; sub: number; onPick: (kind: "title" | "sub", i: number) => void };

function ChoiceRow({ label, items, value, onPick }: { label: string; items: string[]; value: number; onPick: (i: number) => void }) {
  const cur = value % items.length;
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-ink">{label}</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {items.map((t, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={cur === i}
            onClick={() => onPick(i)}
            className={`press whitespace-pre-line rounded-xl border px-3 py-2 text-left text-sm leading-snug ${cur === i ? "border-brand-700 bg-brand-50 font-medium text-ink" : "border-line bg-white text-body hover:bg-subtle"}`}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
