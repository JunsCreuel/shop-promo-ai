"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Layer as KLayer, Stage } from "react-konva";
import { BANNER_SIZES, type BannerSize } from "../banner-editor/templates";
import { LayerNode } from "../banner-editor/nodes";
import { setDraft } from "../banner-editor/draft";
import { canvasSansFamily, loadCanvasSans, loadFontFor } from "../banner-editor/fonts";
import { DEFAULT_OPTIONS, EMPTY_SHOP, SIZE_SHORT, type AutoOptions, type MenuItem, type ShopInput } from "./options";
import { LAYOUT_LABELS, makeSets, type DesignSet, type SetItem } from "./compose";
import { EXAMPLES, moodFrom, parsePrompt, type Parsed } from "./parse";
import { clearPrompt, peekPrompt } from "./promptStore";
import { PromptBox } from "./PromptBox";
import { OptionsPanel } from "./OptionsPanel";

/**
 * 자동 제작 화면 (/create). Suno 처럼 입력창 하나 + 조건 설정.
 * 1단계: 문장은 규칙으로 읽고(parse.ts), 배치 틀 × 색 × 글을 조합해 크기별 한 세트로 만든다.
 * 다음 단계에서 Claude 가 문장·가게 주소·메뉴판 사진을 읽는다.
 */

const INPUT = "h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-2 focus:border-ink";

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

  useEffect(() => {
    if (handoff) clearPrompt();
  }, [handoff]);

  function make() {
    const p = parsePrompt(text);
    setParsed(p);
    setShop((s) => mergeShop(s, p));
    setOpt((o) => ({ ...o, ...p.opt }));
    setSeed(0);
  }

  const eff: AutoOptions = useMemo(() => ({ ...opt, mood: moodFrom(opt.style) ?? moodFrom(text) ?? opt.mood, wish: opt.style }), [opt, text]);
  const sizes = useMemo(() => eff.sizes.map((id) => BANNER_SIZES.find((s) => s.id === id)).filter((s): s is BannerSize => Boolean(s)), [eff.sizes]);
  const sets = useMemo(() => (parsed ? makeSets({ ...shop, photo: photos[0] ?? null }, eff, sizes, seed) : []), [parsed, shop, photos, eff, sizes, seed]);

  // 캔버스 글꼴을 미리 받아 둔 뒤 다시 그린다
  useEffect(() => {
    let alive = true;
    const jobs: Promise<unknown>[] = [loadCanvasSans(fontFamily)];
    for (const s of sets) for (const it of s.items) for (const l of it.layers) if (l.kind === "text" && l.font && l.font !== "sans") jobs.push(loadFontFor(l.font, l.fontWeight, l.text));
    Promise.all(jobs).then(() => alive && setFontsTick((t) => t + 1));
    return () => {
      alive = false;
    };
  }, [sets, fontFamily]);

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
          onSubmit={make}
        />
        {optionsOpen && <OptionsPanel opt={opt} onChange={(patch) => setOpt((o) => ({ ...o, ...patch }))} />}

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
            {parsed.url && (
              <p className="rounded-card bg-brand-50 px-4 py-3 text-sm text-body">
                <b className="font-medium text-brand-700">{parsed.url.kind === "naver" ? "네이버 플레이스" : "가게 홈페이지"} 주소를 받았어요.</b> 주소에서 가게 정보를 읽어 오는 기능은 다음 단계(AI 담당자 연결)에서 켜져요. 지금은 아래에서 가게 정보를 확인해 주세요.
              </p>
            )}
            {parsed.found.length > 0 && (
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

      {sets.length > 0 && (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold">시안</h2>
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

function Preview({ item, fontFamily, wide, onPick }: { item: SetItem; fontFamily: string; wide: boolean; onPick: () => void }) {
  const boxRef = useRef<HTMLButtonElement>(null);
  const [w, setW] = useState(200);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth - 16));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const k = Math.min(w / item.size.width, (wide ? 240 : 300) / item.size.height);
  return (
    <button
      ref={boxRef}
      type="button"
      onClick={onPick}
      className={`press flex flex-col items-center gap-2 rounded-card border border-transparent bg-white p-2 hover:border-brand-500 ${wide ? "col-span-2 md:col-span-4" : ""}`}
    >
      <Stage width={Math.max(1, Math.round(item.size.width * k))} height={Math.max(1, Math.round(item.size.height * k))} scaleX={k} scaleY={k} listening={false}>
        <KLayer>
          {item.layers.map((l) => (
            <LayerNode key={l.id} layer={l} fontFamily={fontFamily} interactive={false} />
          ))}
        </KLayer>
      </Stage>
      <span className="flex w-full items-center justify-between px-1 text-sm">
        <span className="text-muted">{SIZE_SHORT[item.size.id] ?? item.size.label}</span>
        <span className="font-medium text-brand-700">편집하기 →</span>
      </span>
    </button>
  );
}
