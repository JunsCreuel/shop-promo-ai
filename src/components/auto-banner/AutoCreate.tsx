"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Stage } from "react-konva";
import { SharpLayer } from "@/components/banner-editor/SharpLayer";
import { BANNER_SIZES, type BannerSize } from "../banner-editor/templates";
import { LayerNode } from "../banner-editor/nodes";
import { setDraft } from "../banner-editor/draft";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "../banner-editor/fonts";
import { DEFAULT_OPTIONS, EMPTY_SHOP, SIZE_SHORT, type AutoOptions, type MenuItem, type ShopInput } from "./options";
import { LAYOUT_LABELS, composeStyled, makeSets, type DesignSet, type SetItem } from "./compose";
import { buildContent } from "./copy";
import { PALETTES, withAccent } from "./palettes";
import { STYLE_PRESETS, orientationOf, type Orientation, type StyleId } from "./presets";
import { EXAMPLES, moodFrom, parsePrompt, type Parsed } from "./parse";
import { clearPrompt, peekPrompt } from "./promptStore";
import { PromptBox } from "./PromptBox";
import { OptionsPanel } from "./OptionsPanel";
import { callAnalyze, callDesign, callHero, callImage, shrinkForAi, sourceMessage, type AiResult, type AiSource, type DesignHero } from "./aiClient";
import type { BannerSpec } from "./bannerSpec";
import { composeSpec } from "./specRender";

/**
 * 자동 제작 화면 (/create). Suno 처럼 입력창 하나 + 조건 설정.
 * - 만들기를 누르면 먼저 규칙(parse.ts)으로 바로 시안을 보여 주고,
 *   AI 담당자(Claude, /api/auto/analyze)가 문장·가게 홈페이지·메뉴판 사진을 읽은 결과가 오면 시안을 바꾼다.
 * - 원장님이 조건 설정에서 직접 바꾼 값은 AI 가 덮어쓰지 않는다.
 */

const INPUT = "h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-2 focus:border-ink";

type AiState = { status: "idle" | "loading" | "done" | "off" | "error"; message?: string; result?: AiResult; source?: AiSource };

/** AI 가 찾은 값으로 채운다 (빈 값은 건드리지 않음) */
function mergeAi(prev: ShopInput, r: AiResult["shop"]): ShopInput {
  const next = { ...prev };
  for (const k of ["name", "intro", "phone", "benefit", "period"] as const) if (r[k].trim()) next[k] = r[k].trim();
  const menus = r.menus.filter((m) => m.name.trim()).map((m) => ({ name: m.name.trim(), price: m.price.trim() }));
  if (menus.length) next.menus = menus.slice(0, 8);
  return next;
}

/** AI 담당자가 아직 고르지 않았을 때 보여 줄 스타일 */
const DEFAULT_STYLES: StyleId[] = ["directors_cut", "opt_out_editorial", "giant_object"];

/** AI 아트디렉터 시안 하나 (방향별) */
type DesignState = {
  status: "loading" | "done" | "error" | "off";
  message?: string;
  spec?: BannerSpec;
  hero?: DesignHero;
  photo?: string;
  photoStatus?: "idle" | "loading" | "error" | "off";
  photoMsg?: string;
};
const DIRS = ["photo", "event", "proof"] as const;
const XBANNER = BANNER_SIZES.find((b) => b.id === "xbanner")!;

type StyleImages = { status: "idle" | "loading" | "done" | "off" | "error"; message?: string; images: Partial<Record<Orientation, string>> };
export type StyledSet = { style: StyleId; items: SetItem[] };

const CHOSEN_LABEL: Partial<Record<keyof AutoOptions, string>> = { purpose: "용도", tone: "문구 말투", audience: "손님층", sizes: "크기", color: "주 색" };

/** 사용자가 적은 값은 두고, 문장에서 새로 알아낸 값만 덮어쓴다 */
function mergeShop(prev: ShopInput, p: Parsed): ShopInput {
  const next = { ...prev };
  for (const [k, v] of Object.entries(p.shop)) if (v !== undefined && v !== "") (next as Record<string, unknown>)[k] = v;
  return next;
}

export default function AutoCreate({ initialName = "" }: { initialName?: string }) {
  const router = useRouter();
  // 첫 화면에서 넘어온 입력 (새로고침하면 없음)
  const [handoff] = useState(() => peekPrompt());
  const [first] = useState(() => (handoff?.go ? parsePrompt(handoff.text) : null));
  const [text, setText] = useState(handoff?.text ?? initialName);
  const [photos, setPhotos] = useState<string[]>(handoff?.photos ?? []);
  const [opt, setOpt] = useState<AutoOptions>(() => ({ ...(handoff?.opt ?? DEFAULT_OPTIONS), ...(first?.opt ?? {}) }));
  const [shop, setShop] = useState<ShopInput>(() => (first ? mergeShop(EMPTY_SHOP, first) : EMPTY_SHOP));
  const [parsed, setParsed] = useState<Parsed | null>(first);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [seed, setSeed] = useState(0);
  const [fontFamily] = useState(() => canvasSansFamily());
  const [fontsTick, setFontsTick] = useState(0);
  const [ai, setAi] = useState<AiState>({ status: handoff?.go ? "loading" : "idle" });
  const [menuImages, setMenuImages] = useState<string[]>([]);
  // 원장님이 조건 설정에서 직접 바꾼 항목 (AI 가 덮어쓰지 않음)
  const touched = useRef(new Set<keyof AutoOptions>());
  const req = useRef(0);
  const menuRef = useRef<HTMLInputElement>(null);
  const [styleImgs, setStyleImgs] = useState<Partial<Record<StyleId, StyleImages>>>({});
  const [designs, setDesigns] = useState<DesignState[]>([]);
  const designReq = useRef(0);
  const [designFontTick, setDesignFontTick] = useState(0);
  // 비동기 설계 응답 안에서 지금 올린 사진이 있는지 보려고
  const photosRef = useRef<string[]>(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  /** 원장님이 직접 고른 조건을 AI 에게 알려 줄 글 */
  function chosenText(o: AutoOptions): string {
    const lines = [...touched.current].flatMap((k) => (CHOSEN_LABEL[k] ? [`${CHOSEN_LABEL[k]}: ${JSON.stringify(o[k])}`] : []));
    if (o.style.trim()) lines.unshift(`스타일: ${o.style.trim()}`);
    return lines.join("\n");
  }

  async function runAi(t: string, o: AutoOptions, images: string[], ruleSizes: boolean, rule: Partial<ShopInput> = {}) {
    const id = ++req.current;
    designReq.current++;
    setDesigns([]);
    const r = await callAnalyze(t, chosenText(o), images);
    if (id !== req.current) return; // 더 새 요청이 있음
    if (r.kind === "off") return setAi({ status: "off" });
    if (r.kind === "error") return setAi({ status: "error", message: r.message });
    const { result } = r;
    void runDesigns(t, o, result, rule);
    setShop((s) => mergeAi(s, result.shop));
    setOpt((cur) => {
      const keep = (k: keyof AutoOptions) => touched.current.has(k);
      const sizes = result.design.sizes.filter((x) => BANNER_SIZES.some((b) => b.id === x));
      return {
        ...cur,
        purpose: keep("purpose") ? cur.purpose : result.design.purpose,
        tone: keep("tone") ? cur.tone : result.design.tone,
        audience: keep("audience") ? cur.audience : result.design.audience,
        mood: result.design.mood,
        sizes: keep("sizes") || ruleSizes || !sizes.length ? cur.sizes : sizes,
      };
    });
    setParsed((p) => p ?? { shop: {}, opt: {}, url: null, found: [] });
    setAi({ status: "done", result, source: r.source });
    setSeed(0);
  }

  /** AI 아트디렉터 3안 (방향별로 동시에) */
  async function runDesigns(t: string, o: AutoOptions, r: AiResult, rule: Partial<ShopInput>) {
    const id = ++designReq.current;
    setDesigns(DIRS.map(() => ({ status: "loading" })));
    const pick = (a: string | undefined, b: string | undefined) => (a?.trim() ? a.trim() : (b ?? "").trim());
    const ruleMenus = (rule.menus ?? []).filter((m) => m.name.trim());
    const facts = {
      name: pick(r.shop.name, rule.name),
      category: r.shop.category,
      intro: pick(r.shop.intro, rule.intro),
      phone: pick(r.shop.phone, rule.phone),
      benefit: pick(r.shop.benefit, rule.benefit),
      period: pick(r.shop.period, rule.period),
      menus: r.shop.menus.length ? r.shop.menus : ruleMenus,
    };
    // 설계가 끝나면 사진까지 바로 만든다 (원장님이 올린 사진이 있으면 그 사진을 쓴다)
    const photos: Promise<void>[] = [];
    const one = async (d: (typeof DIRS)[number], i: number) => {
      const res = await callDesign(t, chosenText(o), facts, d);
      if (id !== designReq.current) return;
      setDesigns((arr) =>
        arr.map((x, j) => (j !== i ? x : res.kind === "ok" ? { status: "done", spec: res.spec, hero: res.hero, photoStatus: "idle" } : res.kind === "off" ? { status: "off" } : { status: "error", message: res.message })),
      );
      if (res.kind === "ok" && !photosRef.current.length) photos.push(makeDesignPhoto(i, res.hero, id));
    };
    // 첫 안이 긴 지시문을 캐시에 올려 두면 나머지 두 안은 캐시를 읽어서 빠르고 싸다
    // (한꺼번에 보내면 분당 사용 한도에 걸리기 쉬움)
    await one(DIRS[0], 0);
    await Promise.all(DIRS.slice(1).map((d, j) => one(d, j + 1)));
    await Promise.all(photos);
  }

  async function makeDesignPhoto(i: number, given?: DesignHero, reqId?: number) {
    const hero = given ?? designs[i]?.hero;
    if (!hero) return;
    const id = reqId ?? designReq.current;
    setDesigns((arr) => arr.map((x, j) => (j === i ? { ...x, photoStatus: "loading" } : x)));
    const r = await callHero(hero);
    if (id !== designReq.current) return;
    setDesigns((arr) =>
      arr.map((x, j) => (j !== i ? x : r.kind === "ok" ? { ...x, photo: r.image, photoStatus: "idle" } : r.kind === "off" ? { ...x, photoStatus: "off" } : { ...x, photoStatus: "error", photoMsg: r.message })),
    );
  }

  // 첫 화면에서 만들기를 누르고 넘어왔으면 바로 AI 담당자에게 맡긴다
  useEffect(() => {
    if (handoff) clearPrompt();
    // runAi 는 서버 응답을 기다린 뒤에만 state 를 바꾼다 (처음 한 번만 부름)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (handoff?.go) void runAi(handoff.text, opt, [], Boolean(first?.opt.sizes), first?.shop ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function make(images = menuImages) {
    const p = parsePrompt(text);
    const nextOpt = { ...opt, ...p.opt };
    setParsed(p);
    setShop((s) => mergeShop(s, p));
    setOpt(nextOpt);
    setSeed(0);
    setStyleImgs({});
    setAi({ status: "loading" });
    void runAi(text, nextOpt, images, Boolean(p.opt.sizes), p.shop);
  }

  async function pickMenuPhotos(files: FileList | null) {
    if (!files?.length) return;
    const imgs = await Promise.all(Array.from(files).filter((f) => f.type.startsWith("image/")).slice(0, 3).map(shrinkForAi));
    setMenuImages(imgs);
    make(imgs);
  }

  const eff: AutoOptions = useMemo(() => ({ ...opt, mood: moodFrom(opt.style) ?? moodFrom(text) ?? opt.mood, wish: opt.style }), [opt, text]);
  const sizes = useMemo(() => eff.sizes.map((id) => BANNER_SIZES.find((s) => s.id === id)).filter((s): s is BannerSize => Boolean(s)), [eff.sizes]);
  const aiCopy = ai.status === "done" ? (ai.result?.copy ?? null) : null;
  const sets = useMemo(() => (parsed ? makeSets({ ...shop, photo: photos[0] ?? null }, eff, sizes, seed, 2, aiCopy) : []), [parsed, shop, photos, eff, sizes, seed, aiCopy]);

  // AI 아트디렉터 시안 그리기 (글꼴을 받은 뒤 글 폭을 다시 재도록 designFontTick 을 넣는다)
  const footerFacts = useMemo(
    () => ({ phone: shop.phone, address: ai.status === "done" ? (ai.result?.shop.address ?? "") : "", contactLabel: "예약 및 문의", cta: "지금 예약하기", qr: null }),
    [shop.phone, ai],
  );
  const designItems = useMemo(
    () => designs.map((d) => (d.spec ? { size: XBANNER, ...composeSpec(d.spec, footerFacts, d.photo ?? photos[0] ?? null, XBANNER) } : null)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [designs, footerFacts, photos, designFontTick],
  );
  const specKey = designs.map((d) => d.spec?.name ?? d.status).join("|");
  useEffect(() => {
    const specs = designs.flatMap((d) => (d.spec ? [d.spec] : []));
    if (!specs.length) return;
    let alive = true;
    const all = JSON.stringify(specs);
    Promise.all([...["400", "500", "600", "700"].map((w) => loadFontFor("gothic", w, all)), loadFontFor("serif", "500", all), loadFontFor("latin", "600", all), loadFontFor("latin", "500", all, true)]).then(
      () => alive && setDesignFontTick((t) => t + 1),
    );
    return () => {
      alive = false;
    };
    // 설계도가 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specKey]);

  // 스타일 프리셋 시안 (AI 배경 그림 + 글씨)
  const styleIds = useMemo(() => {
    const picked = ai.status === "done" ? (ai.result?.design.styles ?? []) : [];
    return [...new Set([...picked, ...DEFAULT_STYLES])].filter((id): id is StyleId => id in STYLE_PRESETS).slice(0, 3);
  }, [ai]);
  const stylePal = useMemo(() => withAccent(PALETTES[eff.mood][0], eff.color), [eff.mood, eff.color]);
  const styled: StyledSet[] = useMemo(
    () =>
      parsed
        ? styleIds.map((id, i) => {
            const content = buildContent({ ...shop, photo: null }, eff, i, new Date(), aiCopy);
            const imgs = styleImgs[id]?.images ?? {};
            return { style: id, items: sizes.map((size) => ({ size, ...composeStyled(STYLE_PRESETS[id], content, stylePal, size, imgs[orientationOf(size.width, size.height)] ?? null, eff.audience, { textScale: eff.textScale, decor: eff.decor }) })) };
          })
        : [],
    [parsed, styleIds, shop, eff, aiCopy, styleImgs, sizes, stylePal],
  );

  async function makeStyleImages(id: StyleId) {
    const need = [...new Set(sizes.map((s) => orientationOf(s.width, s.height)))];
    setStyleImgs((m) => ({ ...m, [id]: { status: "loading", images: m[id]?.images ?? {} } }));
    const bg = typeof stylePal.bg === "string" ? stylePal.bg : stylePal.bg.from;
    const subject = ai.status === "done" ? (ai.result?.design.subject ?? "") : "";
    const results = await Promise.all(need.map((o) => callImage(id, o, subject, [stylePal.accent, bg], eff.mood)));
    const off = results.find((r) => r.kind === "off");
    const err = results.find((r) => r.kind === "error");
    const images: Partial<Record<Orientation, string>> = {};
    results.forEach((r, i) => {
      if (r.kind === "ok") images[need[i]] = r.image;
    });
    setStyleImgs((m) => ({
      ...m,
      [id]: off ? { status: "off", images } : err && err.kind === "error" ? { status: "error", message: err.message, images } : { status: "done", images },
    }));
  }

  // 캔버스 글꼴을 미리 받아 둔 뒤 다시 그린다
  useEffect(() => {
    let alive = true;
    const jobs: Promise<unknown>[] = [loadCanvasSans(fontFamily)];
    for (const s of [...sets, ...styled]) for (const it of s.items) for (const l of it.layers) if (l.kind === "text" && l.font && l.font !== "sans") jobs.push(loadFontFor(l.font, l.fontWeight, l.text));
    Promise.all(jobs).then(() => alive && setFontsTick((t) => t + 1));
    return () => {
      alive = false;
    };
  }, [sets, styled, fontFamily]);

  const setS = <K extends keyof ShopInput>(k: K, v: ShopInput[K]) => setShop((s) => ({ ...s, [k]: v }));
  const setMenu = (i: number, patch: Partial<MenuItem>) => setS("menus", shop.menus.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  function openInEditor(it: SetItem) {
    setDraft({ size: it.size, background: it.background, layers: it.layers });
    router.push("/banner");
  }

  return (
    <div className="mx-auto max-w-[1120px] px-5 pb-24">
      <div className="mx-auto max-w-[800px] space-y-4">
        <PromptBox
          text={text}
          onText={setText}
          photos={photos}
          onPhotos={setPhotos}
          optionsOpen={optionsOpen}
          onToggleOptions={() => setOptionsOpen((v) => !v)}
          onSubmit={() => make()}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1">
          <button type="button" onClick={() => menuRef.current?.click()} className="press inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand-700 underline-offset-4 hover:underline">
            메뉴판·가격표 사진으로 메뉴 채우기{menuImages.length ? ` (${menuImages.length}장)` : ""}
          </button>
          <input ref={menuRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void pickMenuPhotos(e.target.files)} />
          <p className="text-xs text-muted">＋로 올린 가게 사진은 이 브라우저 안에서만 써요. 메뉴판 사진은 글자를 읽으려고 AI(Anthropic)에 보내고, 저장하지 않아요.</p>
        </div>
        {optionsOpen && (
          <OptionsPanel
            opt={opt}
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
              {EXAMPLES.slice(0, 3).map((e) => (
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

      {designs.length > 0 && (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">AI 디자이너 시안 · X배너</h2>
              <p className="mt-1 text-sm text-muted">요청한 느낌에 맞춰 AI 아트디렉터가 배너를 처음부터 설계하고, 그 설계에 맞는 사진까지 새로 만들어요. 사진을 올리셨다면 올린 사진을 써요.</p>
            </div>
            {ai.status === "done" && ai.result && designs.every((d) => d.status !== "loading") && (
              <button type="button" onClick={() => void runDesigns(text, opt, ai.result!, shop)} className="press inline-flex h-11 shrink-0 items-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-subtle">
                다른 디자인 3안
              </button>
            )}
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {designs.map((d, i) => (
              <DesignCard key={`${i}-${d.spec?.name ?? d.status}-${designFontTick}`} state={d} item={designItems[i]} fontFamily={fontFamily} onPhoto={() => void makeDesignPhoto(i)} onPick={openInEditor} />
            ))}
          </div>
        </section>
      )}

      {styled.length > 0 && (
        <section className="mt-12">
          <div>
            <h2 className="text-xl font-bold">AI 스타일 시안</h2>
            <p className="mt-1 text-sm text-muted">스타일을 고르고 ‘AI 그림으로 완성하기’를 누르면 배경 그림을 새로 그려 실제 걸 수 있는 시안으로 만들어요. 글씨·가격은 그림 위에 따로 얹어서 편집기에서 그대로 고칠 수 있어요.</p>
          </div>
          <div className="mt-6 space-y-8">
            {styled.map((st) => (
              <StyleRow key={`${st.style}-${fontsTick}`} set={st} state={styleImgs[st.style]} fontFamily={fontFamily} onMake={() => void makeStyleImages(st.style)} onPick={openInEditor} />
            ))}
          </div>
        </section>
      )}

      {sets.length > 0 && (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">기본 시안</h2>
              <p className="mt-1 text-sm text-muted">같은 디자인으로 {eff.sizes.map((id) => SIZE_SHORT[id]).join(" · ")}를 한 세트로 만들었어요. 눌러서 편집기에서 마저 고치세요.</p>
            </div>
            <button type="button" onClick={() => setSeed((s) => s + 1)} className="press inline-flex h-11 shrink-0 items-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-subtle">
              다른 시안 보기
            </button>
          </div>
          <div className="mt-6 space-y-8">
            {sets.map((set, i) => (
              <SetRow key={`${set.key}-${fontsTick}`} index={i} set={set} fontFamily={fontFamily} onPick={openInEditor} />
            ))}
          </div>
        </section>
      )}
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
        AI 담당자가 가게를 읽고 문구를 쓰고 있어요… 그동안 간단히 읽은 내용으로 먼저 보여 드려요.
      </p>
    );
  if (ai.status === "off") return <p className="rounded-card bg-subtle px-4 py-3 text-sm text-muted">AI 담당자가 아직 연결되지 않아 간단 읽기로 만들었어요.</p>;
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
        <b className="font-medium text-brand-700">AI 담당자</b> {r.design.reason}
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

/** AI 아트디렉터 시안 카드 */
function DesignCard({ state, item, fontFamily, onPhoto, onPick }: { state: DesignState; item: SetItem | null; fontFamily: string; onPhoto: () => void; onPick: (it: SetItem) => void }) {
  if (state.status === "loading")
    return (
      <div className="flex aspect-[1/3] max-h-[560px] flex-col items-center justify-center gap-3 rounded-card bg-subtle text-sm text-muted" role="status">
        <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
        설계하고 있어요…
      </div>
    );
  if (state.status !== "done" || !item)
    return <div className="rounded-card bg-subtle p-6 text-sm text-muted">{state.status === "off" ? "AI 아트디렉터가 아직 연결되지 않았어요." : state.message}</div>;
  return (
    <div className="space-y-3">
      <div className="relative">
        <Preview item={item} fontFamily={fontFamily} wide={false} maxH={640} onPick={() => onPick(item)} />
        {state.photoStatus === "loading" && !state.photo && (
          <div className="pointer-events-none absolute inset-2 flex flex-col items-center justify-center gap-3 rounded-card bg-white/70 text-sm font-medium text-body backdrop-blur-sm" role="status">
            <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
            AI가 사진을 찍고 있어요… (20~40초)
          </div>
        )}
      </div>
      <p className="text-base font-bold">{state.spec?.name}</p>
      <div className="flex flex-wrap gap-2">
        {state.photoStatus === "loading" ? (
          <p className="flex items-center gap-2 text-sm text-body" role="status">
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
            사진을 만들고 있어요… (20~40초)
          </p>
        ) : (
          <button type="button" onClick={onPhoto} className="press inline-flex h-11 items-center rounded-full bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
            {state.photo ? "AI 사진 다시 만들기" : "AI 사진 만들기"}
          </button>
        )}
        <button type="button" onClick={() => onPick(item)} className="press inline-flex h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-subtle">
          편집하기
        </button>
      </div>
      {state.photoStatus === "off" && <p className="text-sm text-muted">AI 사진 기능이 아직 연결되지 않았어요.</p>}
      {state.photoStatus === "error" && <p className="text-sm text-danger">{state.photoMsg}</p>}
    </div>
  );
}

/** 스타일 프리셋 한 줄: 이름·설명·AI 그림 만들기 버튼 + 크기별 미리보기 */
function StyleRow({ set, state, fontFamily, onMake, onPick }: { set: StyledSet; state?: StyleImages; fontFamily: string; onMake: () => void; onPick: (it: SetItem) => void }) {
  const p = STYLE_PRESETS[set.style];
  const status = state?.status ?? "idle";
  const count = new Set(set.items.map((it) => orientationOf(it.size.width, it.size.height))).size;
  return (
    <div className="rounded-panel bg-subtle p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-base font-bold">{p.name}</p>
          <p className="text-sm text-muted">{p.desc}</p>
        </div>
        {status === "loading" ? (
          <p className="flex items-center gap-2 text-sm text-body" role="status">
            <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand-300 border-t-brand-700" aria-hidden />
            그림을 그리고 있어요… (20~40초)
          </p>
        ) : (
          <button type="button" onClick={onMake} className="press inline-flex h-11 items-center rounded-full bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800 active:bg-brand-900">
            {status === "done" ? "그림 다시 그리기" : `AI 그림으로 완성하기 (그림 ${count}장)`}
          </button>
        )}
      </div>
      {status === "off" && <p className="mt-3 text-sm text-muted">AI 그림 기능이 아직 연결되지 않았어요. 지금은 색 바탕으로만 미리 보여 드려요.</p>}
      {status === "error" && <p className="mt-3 text-sm text-danger">{state?.message}</p>}
      <div className="mt-4 grid grid-cols-2 items-end gap-4 md:grid-cols-4">
        {[...set.items]
          .sort((a, b) => Number(b.size.width / b.size.height > 1.6) - Number(a.size.width / a.size.height > 1.6))
          .map((it) => (
            <Preview key={it.size.id} item={it} fontFamily={fontFamily} wide={it.size.width / it.size.height > 1.6} onPick={() => onPick(it)} />
          ))}
      </div>
    </div>
  );
}

/** 한 세트 (같은 디자인, 여러 크기) */
function SetRow({ index, set, fontFamily, onPick }: { index: number; set: DesignSet; fontFamily: string; onPick: (it: SetItem) => void }) {
  return (
    <div className="rounded-panel bg-subtle p-4 md:p-6">
      <p className="text-base font-bold">
        {String.fromCharCode(65 + index)}안 <span className="ml-2 text-sm font-medium text-muted">{LAYOUT_LABELS[set.layout]}</span>
      </p>
      <div className="mt-4 grid grid-cols-2 items-end gap-4 md:grid-cols-4">
        {[...set.items].sort((a, b) => Number(b.size.width / b.size.height > 1.6) - Number(a.size.width / a.size.height > 1.6)).map((it) => {
          const wide = it.size.width / it.size.height > 1.6;
          return <Preview key={it.size.id} item={it} fontFamily={fontFamily} wide={wide} onPick={() => onPick(it)} />;
        })}
      </div>
    </div>
  );
}

function Preview({ item, fontFamily, wide, onPick, maxH }: { item: SetItem; fontFamily: string; wide: boolean; onPick: () => void; maxH?: number }) {
  const boxRef = useRef<HTMLButtonElement>(null);
  const [w, setW] = useState(200);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth - 16));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const k = Math.min(w / item.size.width, (maxH ?? (wide ? 240 : 300)) / item.size.height);
  return (
    <button
      ref={boxRef}
      type="button"
      onClick={onPick}
      className={`press flex flex-col items-center gap-2 rounded-card border border-transparent bg-white p-2 hover:border-brand-500 ${wide ? "col-span-2 md:col-span-4" : ""}`}
    >
      <Stage width={Math.max(1, Math.round(item.size.width * k))} height={Math.max(1, Math.round(item.size.height * k))} scaleX={k} scaleY={k} listening={false}>
        <SharpLayer>
          {item.layers.map((l) => (
            <LayerNode key={l.id} layer={l} fontFamily={fontFamily} interactive={false} />
          ))}
        </SharpLayer>
      </Stage>
      <span className="flex w-full items-center justify-between px-1 text-sm">
        <span className="text-muted">{SIZE_SHORT[item.size.id] ?? item.size.label}</span>
        <span className="font-medium text-brand-700">편집하기 →</span>
      </span>
    </button>
  );
}
