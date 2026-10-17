"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Layer as KLayer, Stage } from "react-konva";
import { BANNER_SIZES, type BannerSize } from "../banner-editor/templates";
import { LayerNode } from "../banner-editor/nodes";
import { setDraft } from "../banner-editor/draft";
import { loadFontFor } from "../banner-editor/fonts";
import { AUDIENCES, AUTO_SIZE_IDS, MOODS, PURPOSES, TONES, type AutoOptions, type MenuItem, type ShopInput } from "./options";
import { PALETTES } from "./palettes";
import { LAYOUT_LABELS, makeVariants, type Variant } from "./compose";

/**
 * 자동 제작 (1단계, AI 없이).
 * 가게 정보 + 옵션을 고르면 배치 틀 × 색 묶음 × 글을 조합한 시안 4장을 바로 보여 준다.
 * 시안을 고르면 편집기(/banner)로 넘어가 그대로 고칠 수 있다. 모든 것은 브라우저 안에서만 한다.
 */

const SIZES = AUTO_SIZE_IDS.map((id) => BANNER_SIZES.find((s) => s.id === id)).filter((s): s is BannerSize => Boolean(s));
const SHORT_LABEL: Record<string, string> = { xbanner: "X배너", banner3000: "현수막 3m", a2: "포스터 A2", a3: "포스터 A3", a4: "A4 안내문", sns: "SNS 1:1" };

const INPUT = "h-12 w-full rounded-btn border border-line bg-white px-4 text-base outline-none focus:border-2 focus:border-ink";

export default function AutoCreate({ initialName = "" }: { initialName?: string }) {
  const router = useRouter();
  const [shop, setShop] = useState<ShopInput>({
    name: initialName,
    intro: "",
    phone: "",
    benefit: "",
    period: "",
    menus: [{ name: "", price: "" }],
    photo: null,
  });
  const [opt, setOpt] = useState<AutoOptions>({ purpose: "event", mood: "warm", color: null, audience: "all", tone: "polite", sizeId: "a3", wish: "" });
  const [seed, setSeed] = useState(0);
  const [fontFamily] = useState(() => getComputedStyle(document.body).fontFamily);
  const [fontsTick, setFontsTick] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const size = SIZES.find((s) => s.id === opt.sizeId) ?? SIZES[0];
  const variants = useMemo(() => makeVariants(shop, opt, size, seed), [shop, opt, size, seed]);

  // 명조·둥근 글꼴은 쓰는 글자만 받아 오므로 미리 불러 둔 뒤 시안을 다시 그린다
  useEffect(() => {
    let alive = true;
    const jobs = variants.flatMap((v) => v.layers.flatMap((l) => (l.kind === "text" && l.font && l.font !== "sans" ? [loadFontFor(l.font, l.fontWeight, l.text)] : [])));
    Promise.all(jobs).then(() => alive && setFontsTick((t) => t + 1));
    return () => {
      alive = false;
    };
  }, [variants]);

  const set = <K extends keyof ShopInput>(k: K, v: ShopInput[K]) => setShop((s) => ({ ...s, [k]: v }));
  const setO = <K extends keyof AutoOptions>(k: K, v: AutoOptions[K]) => setOpt((o) => ({ ...o, [k]: v }));
  const setMenu = (i: number, patch: Partial<MenuItem>) => set("menus", shop.menus.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (shop.photo) URL.revokeObjectURL(shop.photo);
    set("photo", URL.createObjectURL(file));
  }

  function openInEditor(v: Variant) {
    setDraft({ size, background: v.background, layers: v.layers });
    router.push("/banner");
  }

  const needsMenus = opt.purpose === "price" || opt.purpose === "membership";
  const needsBenefit = opt.purpose !== "holiday";

  return (
    <div className="mx-auto grid max-w-[1120px] gap-8 px-5 py-8 lg:grid-cols-12">
      {/* 입력 */}
      <div className="space-y-8 lg:col-span-5">
        <section className="space-y-4">
          <h2 className="text-lg font-bold">1. 가게 정보</h2>
          <Field label="가게 이름">
            <input className={INPUT} value={shop.name} onChange={(e) => set("name", e.target.value)} placeholder="예: 해운대 피부관리실" />
          </Field>
          <Field label="한 줄 소개 (선택)">
            <input className={INPUT} value={shop.intro} onChange={(e) => set("intro", e.target.value)} placeholder="예: 골목 안 조용한 1인 관리실" />
          </Field>
          <Field label="전화번호 (선택)">
            <input className={INPUT} value={shop.phone} onChange={(e) => set("phone", e.target.value)} placeholder="예: 051-123-4567" inputMode="tel" />
          </Field>
          {needsBenefit && (
            <Field label={opt.purpose === "price" || opt.purpose === "membership" ? "강조할 혜택 (선택)" : "혜택"}>
              <input className={INPUT} value={shop.benefit} onChange={(e) => set("benefit", e.target.value)} placeholder="예: 첫 방문 20% 할인" />
            </Field>
          )}
          <Field label={opt.purpose === "holiday" ? "휴무 기간" : "기간 (선택)"}>
            <input className={INPUT} value={shop.period} onChange={(e) => set("period", e.target.value)} placeholder={opt.purpose === "holiday" ? "예: 10.3 — 10.5" : "예: 10.1 — 10.31"} />
          </Field>
          {needsMenus && (
            <Field label={opt.purpose === "membership" ? "회원권 종류와 가격" : "메뉴와 가격"}>
              <div className="space-y-2">
                {shop.menus.map((m, i) => (
                  <div key={i} className="flex gap-2">
                    <input className={INPUT} value={m.name} onChange={(e) => setMenu(i, { name: e.target.value })} placeholder={opt.purpose === "membership" ? "예: 10회권" : "예: 수분 진정 관리"} />
                    <input className={`${INPUT} w-36 shrink-0`} value={m.price} onChange={(e) => setMenu(i, { price: e.target.value })} placeholder="70000" inputMode="numeric" />
                    {shop.menus.length > 1 && (
                      <button type="button" onClick={() => set("menus", shop.menus.filter((_, j) => j !== i))} className="press h-12 w-12 shrink-0 rounded-btn border border-line text-muted hover:bg-subtle" aria-label="이 줄 지우기">
                        ×
                      </button>
                    )}
                  </div>
                ))}
                {shop.menus.length < 8 && (
                  <button type="button" onClick={() => set("menus", [...shop.menus, { name: "", price: "" }])} className="press h-11 rounded-btn px-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
                    + 한 줄 더
                  </button>
                )}
              </div>
            </Field>
          )}
          <Field label="대표 사진 (선택)">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => fileRef.current?.click()} className="press h-12 rounded-btn border border-line bg-white px-4 text-base font-medium hover:bg-subtle">
                {shop.photo ? "사진 바꾸기" : "사진 고르기"}
              </button>
              {shop.photo && (
                <button type="button" onClick={() => set("photo", null)} className="press h-11 rounded-btn px-3 text-sm text-muted hover:bg-subtle">
                  빼기
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
            </div>
            <p className="mt-2 text-sm text-muted">사진은 이 브라우저 안에서만 쓰고 서버로 보내지 않아요.</p>
          </Field>
        </section>

        <section className="space-y-5">
          <h2 className="text-lg font-bold">2. 원하는 디자인</h2>
          <Chips label="용도" items={PURPOSES} value={opt.purpose} onChange={(v) => setO("purpose", v)} />
          <div>
            <p className="mb-2 text-sm font-medium text-body">분위기</p>
            <div className="grid grid-cols-3 gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setO("mood", m.id)}
                  aria-pressed={opt.mood === m.id}
                  className={`press flex flex-col items-start gap-2 rounded-btn border p-3 text-left text-sm ${opt.mood === m.id ? "border-2 border-brand-500 font-bold" : "border-line hover:bg-subtle"}`}
                >
                  <span className="flex gap-1">
                    {PALETTES[m.id].map((p) => (
                      <span key={p.id} className="h-4 w-4 rounded-full border border-black/10" style={{ background: p.accent }} />
                    ))}
                  </span>
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-body">주 색</p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setO("color", null)} aria-pressed={!opt.color} className={`press h-11 rounded-btn border px-4 text-sm ${!opt.color ? "border-2 border-brand-500 font-bold" : "border-line hover:bg-subtle"}`}>
                분위기에 맞춰 자동
              </button>
              <label className={`press flex h-11 cursor-pointer items-center gap-2 rounded-btn border px-4 text-sm ${opt.color ? "border-2 border-brand-500 font-bold" : "border-line hover:bg-subtle"}`}>
                <input type="color" value={opt.color ?? "#c4501a"} onChange={(e) => setO("color", e.target.value)} className="h-6 w-6 cursor-pointer" />
                가게 대표색 고르기
              </label>
            </div>
          </div>
          <Chips label="손님층" items={AUDIENCES} value={opt.audience} onChange={(v) => setO("audience", v)} />
          <Chips label="문구 말투" items={TONES} value={opt.tone} onChange={(v) => setO("tone", v)} />
          <Chips label="크기" items={SIZES.map((s) => ({ id: s.id, label: SHORT_LABEL[s.id] ?? s.label }))} value={opt.sizeId} onChange={(v) => setO("sizeId", v)} />
          <Field label="원하는 느낌 (선택)">
            <textarea value={opt.wish} onChange={(e) => setO("wish", e.target.value)} rows={2} placeholder="예: 호텔 스파 같은 느낌으로" className="w-full rounded-btn border border-line bg-white p-4 text-base outline-none focus:border-2 focus:border-ink" />
            <p className="mt-2 text-sm text-muted">다음 단계에서 AI 담당자가 이 내용까지 읽고 반영해요.</p>
          </Field>
        </section>
      </div>

      {/* 시안 */}
      <div className="lg:col-span-7">
        <div className="lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">3. 시안 고르기</h2>
            <button type="button" onClick={() => setSeed((s) => s + 1)} className="press h-11 rounded-btn border border-line bg-white px-4 text-sm font-medium hover:bg-subtle">
              다른 시안 보기
            </button>
          </div>
          <p className="mt-1 text-sm text-muted">고친 내용이 바로 반영돼요. 마음에 드는 시안을 눌러 편집기에서 마저 고치세요.</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {variants.map((v) => (
              <Preview key={`${v.key}-${fontsTick}`} variant={v} size={size} fontFamily={fontFamily} onPick={() => openInEditor(v)} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-body">{label}</span>
      {children}
    </label>
  );
}

function Chips<T extends string>({ label, items, value, onChange }: { label: string; items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-body">{label}</p>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            onClick={() => onChange(it.id)}
            aria-pressed={value === it.id}
            className={`press h-11 rounded-full border px-4 text-sm ${value === it.id ? "border-brand-700 bg-brand-700 font-medium text-white" : "border-line bg-white hover:bg-subtle"}`}
          >
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 시안 미리보기 한 장 */
function Preview({ variant, size, fontFamily, onPick }: { variant: Variant; size: BannerSize; fontFamily: string; onPick: () => void }) {
  const boxRef = useRef<HTMLButtonElement>(null);
  const [w, setW] = useState(240);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth - 16));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const k = Math.min(w / size.width, 380 / size.height);
  return (
    <button ref={boxRef} type="button" onClick={onPick} className="press group flex flex-col items-center gap-3 rounded-card border border-line-soft bg-subtle p-2 hover:border-brand-500">
      <div className="flex h-full min-h-[120px] w-full items-center justify-center">
        <Stage width={Math.round(size.width * k)} height={Math.round(size.height * k)} scaleX={k} scaleY={k} listening={false}>
          <KLayer>
            {variant.layers.map((l) => (
              <LayerNode key={l.id} layer={l} fontFamily={fontFamily} interactive={false} />
            ))}
          </KLayer>
        </Stage>
      </div>
      <span className="flex w-full items-center justify-between px-1 pb-1 text-sm">
        <span className="text-muted">{LAYOUT_LABELS[variant.layout]}</span>
        <span className="font-medium text-brand-700">이걸로 편집하기 →</span>
      </span>
    </button>
  );
}
