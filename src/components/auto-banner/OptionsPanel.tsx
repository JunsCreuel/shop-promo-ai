"use client";

import {
  AUDIENCES,
  AUTO_SIZE_IDS,
  PURPOSES,
  SIZE_SHORT,
  TONES,
  type AutoOptions,
  type PresetChoice,
} from "./options";
import { STYLE_IDS, STYLE_PRESETS } from "./presets";
import { PHOTO_LOOKS } from "./looks";
import { sizeAllowed, styleAllowed, unlockLabel, type CreditPlan } from "@/lib/credits/plans";

/**
 * 조건 설정. 디자인 스타일(예시 그림 카드)·크기는 하나씩만 고르고, 용도·색·손님층·말투·글자 크기·장식을 고른다.
 */
/** 스타일 카드 (예시 그림: public/styles/, 실제 AI 그림으로 만든 것) */
const STYLE_CARDS: { id: PresetChoice; name: string; desc: string; img: string | null }[] = [
  { id: "auto", name: "추천", desc: "요청에 맞춰 골라 드려요", img: null },
  ...STYLE_IDS.map((id) => ({
    id,
    name: STYLE_PRESETS[id].name,
    desc: STYLE_PRESETS[id].desc,
    img: `/styles/${id}.jpg`,
  })),
];

const SWATCHES = [
  "#c4501a",
  "#8a5a35",
  "#8b3a50",
  "#e0506b",
  "#8565c4",
  "#23395d",
  "#2f7d6d",
  "#5f7a50",
  "#111111",
];

/** plan 이 없으면(첫 화면·관리자) 모두 고를 수 있다 */
export function OptionsPanel({
  opt,
  onChange,
  plan,
  inForm = false,
}: {
  opt: AutoOptions;
  onChange: (patch: Partial<AutoOptions>) => void;
  plan?: CreditPlan | null;
  inForm?: boolean;
}) {
  const size = opt.sizes[0] ?? "xbanner";
  const styleOk = (id: string) => !plan || styleAllowed(plan, id);
  const sizeOk = (id: string) => !plan || sizeAllowed(plan, id);
  const pickSize = (id: string) => onChange({ sizes: [id] });

  return (
    <div className="space-y-6 rounded-panel border border-line bg-white p-5 text-left md:p-6">
      {/* 작업 화면(입력 양식)에서는 스타일 고르기를 뺀다 (2026-10-27 사용자 지시): 시안 4장이 서로 다른 스타일로 나온다 */}
      {!inForm && (
        <Section title="디자인 스타일" hint="하나만 골라 주세요">
          <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
            {STYLE_CARDS.map((c) => {
              const on = opt.preset === c.id;
              const locked = !styleOk(c.id);
              const off = locked;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onChange({ preset: c.id })}
                  disabled={off}
                  aria-pressed={on}
                  className={`press group flex flex-col overflow-hidden rounded-card border bg-white text-left disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-brand-700 ring-2 ring-brand-700" : "border-line hover:border-ink"}`}
                >
                  <span className="relative block aspect-[9/14] w-full overflow-hidden bg-subtle">
                    {c.img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={c.img}
                        alt=""
                        className="h-full w-full object-cover object-top"
                        loading="lazy"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-brand-50 text-xl font-bold text-brand-700">
                        PROMO
                      </span>
                    )}
                    {on && (
                      <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-xs text-white">
                        ✓
                      </span>
                    )}
                  </span>
                  <span className="block px-2 py-2">
                    <span className="block text-sm font-bold text-ink">{c.name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">
                      {locked ? unlockLabel("style", c.id) : off ? "X배너에서만 써요" : c.desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Section>
      )}

      {/* 입력 양식 안에서는 용도·크기를 양식이 따로 받는다 */}
      {!inForm && (
        <div className="grid gap-6 md:grid-cols-2">
          <Section title="용도">
            <Segmented
              items={PURPOSES}
              value={opt.purpose}
              onChange={(v) => onChange({ purpose: v })}
            />
          </Section>
          <Section title="크기" hint="하나만 골라 주세요">
            <Segmented
              items={AUTO_SIZE_IDS.map((id) => ({
                id,
                label: sizeOk(id)
                  ? SIZE_SHORT[id]
                  : `${SIZE_SHORT[id]} · ${unlockLabel("size", id)}`,
                disabled: !sizeOk(id),
              }))}
              value={size}
              onChange={pickSize}
            />
          </Section>
        </div>
      )}

      <Section title="사진 느낌">
        <Segmented
          items={[...PHOTO_LOOKS]}
          value={opt.look}
          onChange={(v) => onChange({ look: v })}
        />
      </Section>

      <Section title="주 색">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChange({ color: null })}
            aria-pressed={!opt.color}
            className={`press inline-flex h-11 items-center rounded-full border px-3 text-sm ${!opt.color ? "border-ink bg-ink font-semibold text-white" : "border-line bg-white text-body hover:bg-subtle"}`}
          >
            스타일에 맞춰 자동
          </button>
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onChange({ color: c })}
              aria-label={`주 색 ${c}`}
              aria-pressed={opt.color === c}
              className={`press h-11 w-11 rounded-full border border-black/10 ${opt.color === c ? "ring-2 ring-ink ring-offset-2" : ""}`}
              style={{ background: c }}
            />
          ))}
          <label className="press inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-3 text-sm text-body hover:bg-subtle">
            <input
              type="color"
              value={opt.color ?? "#c4501a"}
              onChange={(e) => onChange({ color: e.target.value })}
              className="h-5 w-5 cursor-pointer"
            />
            가게 대표색
          </label>
        </div>
      </Section>

      <div className="grid gap-6 md:grid-cols-2">
        <Section title="손님층">
          <Segmented
            items={AUDIENCES}
            value={opt.audience}
            onChange={(v) => onChange({ audience: v })}
          />
        </Section>
        <Section title="문구 말투">
          <Segmented items={TONES} value={opt.tone} onChange={(v) => onChange({ tone: v })} />
        </Section>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Slider
          label="글자 크기"
          min={80}
          max={130}
          step={5}
          value={Math.round(opt.textScale * 100)}
          display={`${Math.round(opt.textScale * 100)}%`}
          onChange={(v) => onChange({ textScale: v / 100 })}
        />
        <Slider
          label="장식"
          min={0}
          max={2}
          step={1}
          value={opt.decor}
          display={["없음", "보통", "많이"][opt.decor]}
          onChange={(v) => onChange({ decor: v })}
        />
      </div>
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-3 flex items-baseline gap-2">
        <p className="text-sm font-bold text-ink">{title}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          onClick={() => onChange(it.id)}
          disabled={it.disabled}
          aria-pressed={value === it.id}
          className={`press inline-flex h-11 items-center rounded-full border px-3 text-sm ${value === it.id ? "border-ink bg-ink font-semibold text-white" : "border-line bg-white text-body hover:bg-subtle"} disabled:cursor-not-allowed disabled:opacity-40`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  display,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-3 flex items-baseline justify-between">
        <span className="text-sm font-bold text-ink">{label}</span>
        <span className="text-sm tabular-nums text-muted">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-brand-700"
      />
    </label>
  );
}
