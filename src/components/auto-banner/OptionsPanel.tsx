"use client";

import { AUDIENCES, AUTO_SIZE_IDS, PURPOSES, SIZE_SHORT, STYLE_TAGS, TONES, type AutoOptions } from "./options";

/**
 * 조건 설정 (Suno 만들기 화면의 Styles·More Options 처럼).
 * 스타일 칸에 태그를 눌러 넣고, 용도·크기·색·손님층·말투·글자 크기·장식을 고른다.
 */
const SWATCHES = ["#c4501a", "#8a5a35", "#8b3a50", "#e0506b", "#8565c4", "#23395d", "#2f7d6d", "#5f7a50", "#111111"];

export function OptionsPanel({ opt, onChange }: { opt: AutoOptions; onChange: (patch: Partial<AutoOptions>) => void }) {
  const tags = opt.style.split(",").map((t) => t.trim()).filter(Boolean);
  const toggleTag = (t: string) => onChange({ style: (tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t]).join(", ") });
  const toggleSize = (id: string) => {
    const next = opt.sizes.includes(id) ? opt.sizes.filter((s) => s !== id) : [...opt.sizes, id];
    if (next.length) onChange({ sizes: AUTO_SIZE_IDS.filter((s) => next.includes(s)) });
  };

  return (
    <div className="space-y-6 rounded-panel border border-line bg-white p-5 text-left md:p-6">
      <Section title="스타일" hint="눌러서 넣거나 직접 적어 주세요">
        <textarea
          value={opt.style}
          onChange={(e) => onChange({ style: e.target.value })}
          rows={2}
          maxLength={200}
          placeholder="예: 고급스러운, 호텔 스파, 골드 포인트"
          className="w-full resize-none rounded-btn border border-line bg-subtle px-4 py-3 text-base outline-none focus:border-ink focus:bg-white"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {STYLE_TAGS.map((t) => {
            const on = tags.includes(t);
            return (
              <button
                key={t}
                type="button"
                onClick={() => toggleTag(t)}
                aria-pressed={on}
                className={`press inline-flex h-11 items-center gap-1 rounded-full border px-3 text-sm ${on ? "border-brand-700 bg-brand-50 font-medium text-brand-700" : "border-line bg-white text-body hover:bg-subtle"}`}
              >
                {on ? "✓" : "+"} {t}
              </button>
            );
          })}
        </div>
      </Section>

      <div className="grid gap-6 md:grid-cols-2">
        <Section title="용도">
          <Segmented items={PURPOSES} value={opt.purpose} onChange={(v) => onChange({ purpose: v })} />
        </Section>
        <Section title="크기" hint="여러 개 고르면 한 세트로 만들어요">
          <div className="flex flex-wrap gap-2">
            {AUTO_SIZE_IDS.map((id) => {
              const on = opt.sizes.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleSize(id)}
                  aria-pressed={on}
                  className={`press inline-flex h-11 items-center gap-1 rounded-full border px-3 text-sm ${on ? "border-ink bg-ink font-medium text-white" : "border-line bg-white text-body hover:bg-subtle"}`}
                >
                  {on && "✓"} {SIZE_SHORT[id]}
                </button>
              );
            })}
          </div>
        </Section>
      </div>

      <Section title="주 색">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChange({ color: null })}
            aria-pressed={!opt.color}
            className={`press inline-flex h-11 items-center rounded-full border px-3 text-sm ${!opt.color ? "border-ink bg-ink font-medium text-white" : "border-line bg-white text-body hover:bg-subtle"}`}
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
            <input type="color" value={opt.color ?? "#c4501a"} onChange={(e) => onChange({ color: e.target.value })} className="h-5 w-5 cursor-pointer" />
            가게 대표색
          </label>
        </div>
      </Section>

      <div className="grid gap-6 md:grid-cols-2">
        <Section title="손님층">
          <Segmented items={AUDIENCES} value={opt.audience} onChange={(v) => onChange({ audience: v })} />
        </Section>
        <Section title="문구 말투">
          <Segmented items={TONES} value={opt.tone} onChange={(v) => onChange({ tone: v })} />
        </Section>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Slider label="글자 크기" min={80} max={130} step={5} value={Math.round(opt.textScale * 100)} display={`${Math.round(opt.textScale * 100)}%`} onChange={(v) => onChange({ textScale: v / 100 })} />
        <Slider label="장식" min={0} max={2} step={1} value={opt.decor} display={["없음", "보통", "많이"][opt.decor]} onChange={(v) => onChange({ decor: v })} />
      </div>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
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

function Segmented<T extends string>({ items, value, onChange }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          onClick={() => onChange(it.id)}
          aria-pressed={value === it.id}
          className={`press inline-flex h-11 items-center rounded-full border px-3 text-sm ${value === it.id ? "border-ink bg-ink font-medium text-white" : "border-line bg-white text-body hover:bg-subtle"}`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function Slider({ label, min, max, step, value, display, onChange }: { label: string; min: number; max: number; step: number; value: number; display: string; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-3 flex items-baseline justify-between">
        <span className="text-sm font-bold text-ink">{label}</span>
        <span className="text-sm tabular-nums text-muted">{display}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-brand-700" />
    </label>
  );
}
